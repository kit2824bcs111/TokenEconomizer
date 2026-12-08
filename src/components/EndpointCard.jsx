import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";
import {
  createProxyApiKey,
  getUpstreamCredentialStatus,
  listProxyApiKeys,
  removeUpstreamCredential,
  revokeProxyApiKey,
  saveUpstreamCredential,
} from "@/lib/server-fns";
import { inputClass } from "./Field";

export default function EndpointCard() {
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [keys, setKeys] = useState([]);
  const [newKey, setNewKey] = useState("");
  const [providerKey, setProviderKey] = useState("");
  const [credentialConfigured, setCredentialConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listKeys = useServerFn(listProxyApiKeys);
  const issueKey = useServerFn(createProxyApiKey);
  const revokeKey = useServerFn(revokeProxyApiKey);
  const getCredentialStatus = useServerFn(getUpstreamCredentialStatus);
  const saveCredential = useServerFn(saveUpstreamCredential);
  const removeCredential = useServerFn(removeUpstreamCredential);

  useEffect(() => {
    setOrigin(window.location.origin);
    Promise.all([listKeys(), getCredentialStatus()])
      .then(([keyList, credential]) => {
        setKeys(keyList);
        setCredentialConfigured(credential.configured);
      })
      .catch((loadError) => setError(loadError?.message || "Could not load proxy credentials."))
      .finally(() => setLoading(false));
  }, []);

  const base = `${origin || "https://your-app.example.com"}/api/proxy/v1`;
  const endpoint = `${base}/chat/completions`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(endpoint);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Could not copy the endpoint.");
    }
  };

  const onIssueKey = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await issueKey();
      setKeys((current) => [result.record, ...current]);
      setNewKey(result.key);
    } catch (issueError) {
      setError(issueError?.message || "Could not create a proxy key.");
    } finally {
      setBusy(false);
    }
  };

  const onRevokeKey = async (key) => {
    setBusy(true);
    setError("");
    try {
      const revoked = await revokeKey({ data: { keyId: key.id } });
      setKeys((current) => current.map((item) => (item.id === revoked.id ? revoked : item)));
    } catch (revokeError) {
      setError(revokeError?.message || "Could not revoke the proxy key.");
    } finally {
      setBusy(false);
    }
  };

  const onSaveCredential = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveCredential({ data: { apiKey: providerKey } });
      setProviderKey("");
      setCredentialConfigured(true);
      toast.success("Upstream API key encrypted and saved.");
    } catch (saveError) {
      setError(saveError?.message || "Could not save the upstream API key.");
    } finally {
      setBusy(false);
    }
  };

  const onRemoveCredential = async () => {
    setBusy(true);
    setError("");
    try {
      await removeCredential();
      setCredentialConfigured(false);
      toast.success("Upstream API key removed.");
    } catch (removeError) {
      setError(removeError?.message || "Could not remove the upstream API key.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="label-mono">Proxy endpoint</p>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          <span className="num text-[10px] text-muted-foreground">openai-compatible</span>
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-lg border border-border/70 bg-black/40 px-3 py-2">
        <code className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-foreground/90">{endpoint}</code>
        <button
          type="button"
          onClick={copy}
          className="flex shrink-0 items-center gap-1 rounded-md border border-border px-1.5 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground"
        >
          {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
          {copied ? "copied" : "copy"}
        </button>
      </div>

      <pre className="mt-3 overflow-x-auto rounded-lg border border-border/50 bg-black/25 p-3 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
{`OPENAI_BASE_URL=${base}
OPENAI_API_KEY=<one-time TokenEconomizer proxy key>`}
      </pre>

      <div className="mt-4 border-t border-border/60 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="label-mono">Proxy API keys</p>
            <p className="mt-1 text-[11px] text-muted-foreground">Keys authenticate coding agents and are shown only once.</p>
          </div>
          <button
            type="button"
            onClick={onIssueKey}
            disabled={busy || loading}
            className="shrink-0 rounded-lg border border-border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            create key
          </button>
        </div>

        {newKey && (
          <div className="mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3">
            <p className="text-[11px] text-foreground">Copy this key now. It cannot be retrieved again.</p>
            <code className="mt-1 block break-all font-mono text-[11px] text-primary">{newKey}</code>
          </div>
        )}

        {keys.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center gap-2 font-mono text-[10px]">
                <span className="text-muted-foreground">{key.key_prefix}…</span>
                <span className={key.revoked_at ? "text-muted-foreground/50" : "text-primary"}>
                  {key.revoked_at ? "revoked" : "active"}
                </span>
                {!key.revoked_at && (
                  <button
                    type="button"
                    onClick={() => onRevokeKey(key)}
                    disabled={busy}
                    className="ml-auto text-muted-foreground underline-offset-2 hover:text-destructive hover:underline disabled:opacity-50"
                  >
                    revoke
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={onSaveCredential} className="mt-4 border-t border-border/60 pt-4">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="label-mono">Your upstream API key</p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {credentialConfigured ? "Saved encrypted for this account." : "Stored encrypted and sent only to the fixed upstream host."}
            </p>
          </div>
          {credentialConfigured && (
            <button type="button" onClick={onRemoveCredential} disabled={busy} className="font-mono text-[10px] text-muted-foreground hover:text-destructive disabled:opacity-50">
              remove
            </button>
          )}
        </div>
        <div className="mt-2 flex gap-2">
          <input
            type="password"
            autoComplete="new-password"
            className={inputClass}
            value={providerKey}
            onChange={(event) => setProviderKey(event.target.value)}
            placeholder={credentialConfigured ? "Enter a new key to replace it" : "Provider API key"}
          />
          <button
            type="submit"
            disabled={busy || !providerKey.trim()}
            className="shrink-0 rounded-lg bg-primary px-3 py-2 text-[11px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            save
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-3 text-[11px] text-destructive">{error}</p>}
    </div>
  );
}
