import { useState } from "react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthError, AuthLink, SubmitButton } from "@/components/auth/parts";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Label } from "@/components/ui/label";
import { beginEmailOtp, verifyEmailOtp } from "@/lib/authMfa";
import { resumeMfa } from "@/lib/authMfaFlow";
import { safeReturnTo } from "@/lib/authReturnTo";

export function RegisterPage() {
  const returnTo = safeReturnTo();
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [step, setStep] = useState("email");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendCode(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await beginEmailOtp(email);
      setStep("otp");
    } catch (err) {
      setError(err.message || "Could not send a verification code.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await verifyEmailOtp(email, otpCode);
      const challenge = await resumeMfa();
      window.location.replace(challenge
        ? `/mfa?returnTo=${encodeURIComponent(returnTo)}`
        : returnTo);
    } catch (err) {
      setError(err.message || "Invalid or expired verification code.");
      setBusy(false);
    }
  }

  async function resend() {
    setError("");
    try {
      await beginEmailOtp(email);
    } catch (err) {
      setError(err.message || "Could not resend the verification code.");
    }
  }

  return (
    <AuthLayout title="Accept invitation">
      {step === "email" ? (
        <form onSubmit={sendCode} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enter the email address that was invited. Public account creation is disabled.
          </p>
          <AuthError>{error}</AuthError>
          <div className="space-y-2">
            <Label htmlFor="register-email">Email address</Label>
            <Input id="register-email" type="email" autoComplete="email" autoFocus placeholder="you@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} className="h-10" required />
          </div>
          <SubmitButton busy={busy} busyLabel="Sending code...">Send verification code</SubmitButton>
        </form>
      ) : (
        <form onSubmit={verify}>
          <p className="mb-4 text-sm text-muted-foreground">
            If the invited account exists, a code was sent to <span className="font-medium text-foreground">{email}</span>.
          </p>
          <AuthError>{error}</AuthError>
          <div className="mb-6 flex justify-center">
            <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} autoFocus autoComplete="one-time-code">
              <InputOTPGroup>
                {[0, 1, 2, 3, 4, 5].map((i) => <InputOTPSlot key={i} index={i} />)}
              </InputOTPGroup>
            </InputOTP>
          </div>
          <SubmitButton busy={busy} busyLabel="Verifying..." disabled={busy || otpCode.length < 6}>
            Verify email
          </SubmitButton>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Didn't receive the code?{" "}
            <button type="button" onClick={resend} className="font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
              Resend
            </button>
          </p>
        </form>
      )}
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <AuthLink to="/login" returnTo={returnTo}>Log in</AuthLink>
      </p>
    </AuthLayout>
  );
}
