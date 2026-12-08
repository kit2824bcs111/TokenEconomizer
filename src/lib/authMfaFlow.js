import { getSupabaseBrowserClient } from "@/lib/supabaseClient";
import { sanitizeReturnTo } from "@/lib/authReturnTo";

const providerNames = {
  google: "google",
  microsoft: "azure",
  facebook: "facebook",
  apple: "apple",
};

const mfaMethodName = (factor) => (factor.factor_type === "phone" ? "sms" : factor.factor_type);

function challengeFromFactors(factors) {
  const verified = factors.all.filter((factor) => factor.status === "verified");
  return {
    mfa_required: true,
    next_step: "verify",
    mfa_methods: [...new Set(verified.map(mfaMethodName))],
    factor_ids: Object.fromEntries(verified.map((factor) => [mfaMethodName(factor), factor.id])),
    phone_hint: verified.find((factor) => factor.factor_type === "phone")?.phone ?? "",
  };
}

export async function loginWithMfa(email, password) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;

  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError) throw assuranceError;
  if (assurance.currentLevel === "aal2" || assurance.nextLevel !== "aal2") return { mfa_required: false };

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) throw factorsError;
  return challengeFromFactors(factors);
}

export async function loadSignInOptions() {
  const env = import.meta.env;
  return {
    name: "TokenEconomizer",
    auth_config: {
      enable_google_login: env.VITE_AUTH_GOOGLE_ENABLED !== "false",
      enable_microsoft_login: env.VITE_AUTH_MICROSOFT_ENABLED === "true",
      enable_facebook_login: env.VITE_AUTH_FACEBOOK_ENABLED === "true",
      enable_apple_login: env.VITE_AUTH_APPLE_ENABLED === "true",
      enable_sso_login: Boolean(env.VITE_SUPABASE_SSO_DOMAIN),
      use_workspace_sso: Boolean(env.VITE_SUPABASE_SSO_DOMAIN),
      enable_username_password: true,
    },
  };
}

export async function signInWithProvider(provider, returnTo, { manage = false } = {}) {
  const supabase = getSupabaseBrowserClient();
  const callback = new URL("/auth/callback", window.location.origin);
  callback.searchParams.set("returnTo", sanitizeReturnTo(returnTo));
  if (manage) callback.searchParams.set("manage", "1");

  if (provider === "sso") {
    const domain = import.meta.env.VITE_SUPABASE_SSO_DOMAIN;
    if (!domain) throw new Error("Configure VITE_SUPABASE_SSO_DOMAIN to enable SSO.");
    const { error } = await supabase.auth.signInWithSSO({
      domain,
      options: { redirectTo: callback.toString() },
    });
    if (error) throw error;
    return;
  }

  const supabaseProvider = providerNames[provider];
  if (!supabaseProvider) throw new Error(`Unsupported sign-in provider: ${provider}`);
  const { error } = await supabase.auth.signInWithOAuth({
    provider: supabaseProvider,
    options: {
      redirectTo: callback.toString(),
      ...(provider === "microsoft" ? { scopes: "email" } : {}),
    },
  });
  if (error) throw error;
}

export async function signInToManageMfa(email, password) {
  const result = await loginWithMfa(email, password);
  return result.mfa_required ? result : { mfa_required: true, next_step: "enroll", mfa_methods: [] };
}

export async function resumeMfa() {
  const supabase = getSupabaseBrowserClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error && error.status !== 401 && error.name !== "AuthSessionMissingError") throw error;
  if (!user) return null;

  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError) throw assuranceError;
  if (assurance.currentLevel === "aal2" || assurance.nextLevel !== "aal2") return null;

  const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
  if (factorsError) throw factorsError;
  return challengeFromFactors(factors);
}

export function mfaSession(challenge = {}) {
  const supabase = getSupabaseBrowserClient();
  const factorIds = { ...(challenge.factor_ids || {}) };
  const pendingIds = {};
  const challengeIds = {};

  const findFactor = async (method, includeUnverified = false) => {
    if (factorIds[method] || pendingIds[method]) return factorIds[method] || pendingIds[method];
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw error;
    const factorType = method === "sms" ? "phone" : method;
    const factor = data.all.find((candidate) =>
      candidate.factor_type === factorType && (includeUnverified || candidate.status === "verified"),
    );
    if (!factor) return null;
    if (factor.status === "verified") factorIds[method] = factor.id;
    else pendingIds[method] = factor.id;
    return factor.id;
  };

  const makeChallenge = async (method) => {
    const factorId = await findFactor(method);
    if (!factorId) throw new Error(`No verified ${method === "sms" ? "phone" : method} factor is enrolled.`);
    const { data, error } = await supabase.auth.mfa.challenge({ factorId });
    if (error) throw error;
    challengeIds[method] = data.id;
    return { factorId, challengeId: data.id };
  };

  const verify = async (code, method) => {
    const { factorId, challengeId } = challengeIds[method]
      ? { factorId: await findFactor(method), challengeId: challengeIds[method] }
      : await makeChallenge(method);
    const { data, error } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
    if (error) throw error;
    delete challengeIds[method];
    return data;
  };

  const session = {
    verify: (code, method) => verify(code, method),
    sendSignInCode: async () => {
      await makeChallenge("sms");
    },
    setupAuthenticator: async () => {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Authenticator app",
      });
      if (error) throw error;
      pendingIds.totp = data.id;
      return {
        secret_formatted: data.totp.secret,
        qr_code: data.totp.qr_code.startsWith("data:")
          ? data.totp.qr_code
          : `data:image/svg+xml;utf8,${encodeURIComponent(data.totp.qr_code)}`,
      };
    },
    confirmAuthenticator: async (code) => {
      const factorId = pendingIds.totp;
      if (!factorId) throw new Error("Start authenticator setup before verifying the code.");
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;
      const { data, error } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code,
      });
      if (error) throw error;
      factorIds.totp = factorId;
      delete pendingIds.totp;
      return data;
    },
    sendPhoneCode: async (phoneNumber) => {
      let factorId = pendingIds.sms;
      if (!factorId) {
        const { data, error } = await supabase.auth.mfa.enroll({
          factorType: "phone",
          phone: phoneNumber,
          friendlyName: "Phone",
        });
        if (error) throw error;
        factorId = data.id;
        pendingIds.sms = factorId;
      }
      const { data, error } = await supabase.auth.mfa.challenge({ factorId });
      if (error) throw error;
      challengeIds.sms = data.id;
      return data;
    },
    confirmPhone: async (code) => {
      const result = await verify(code, "sms");
      factorIds.sms = pendingIds.sms;
      delete pendingIds.sms;
      return result;
    },
    status: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      const verified = data.all.filter((factor) => factor.status === "verified");
      return {
        methods: [...new Set(verified.map(mfaMethodName))],
        phone_hint: verified.find((factor) => factor.factor_type === "phone")?.phone ?? "",
      };
    },
    sendProofCode: async () => {
      await makeChallenge("sms");
    },
    removeMethod: async (method, code) => {
      const factorId = await findFactor(method);
      if (!factorId) throw new Error("That MFA factor is no longer enrolled.");
      await verify(code, method);
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
    },
    forgetDevices: async () => {},
  };

  return session;
}

export function finishSignIn(_accessToken, returnTo) {
  window.location.replace(sanitizeReturnTo(returnTo));
}
