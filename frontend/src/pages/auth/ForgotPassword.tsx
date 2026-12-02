import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "./AuthLayout";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { post } from "@/lib/api";

export default function ForgotPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [resetToken, setResetToken] = useState(params.get("token") ?? "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestReset(event: React.FormEvent) {
    event.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast.error("Enter a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const response = await post<{ detail: string; reset_token?: string }>("/auth/forgot-password", { email });
      setSent(true);
      // In development the backend returns a token so the flow is testable
      // without an email provider. Production installs deliver it by email.
      if (response.reset_token) setResetToken(response.reset_token);
      toast.success("Reset instructions generated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function completeReset(event: React.FormEvent) {
    event.preventDefault();
    if (password.length < 8) {
      toast.error("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await post("/auth/reset-password", { token: resetToken, password });
      toast.success("Password updated. Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Reset failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={resetToken ? "Set a new password" : "Reset your password"}
      subtitle={resetToken ? "Choose a new password for your account." : "We will generate reset instructions for your account email."}
      sideTitle="Secure access to your workspace."
      sidePoints={["Passwords hashed with bcrypt", "Short-lived access tokens", "HTTP-only refresh cookies"]}
      footer={
        <Link to="/login" className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      }
    >
      {resetToken ? (
        <form onSubmit={completeReset} className="space-y-4">
          <FormField label="New password" htmlFor="password">
            <Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" />
          </FormField>
          <FormField label="Confirm password" htmlFor="confirm">
            <Input id="confirm" type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Repeat the password" />
          </FormField>
          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            Update password
          </Button>
        </form>
      ) : sent ? (
        <div>
          <div className="flex items-start gap-3 rounded-lg border border-success/20 bg-success/5 p-3.5">
            <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            <div>
              <p className="text-[12.5px] font-medium text-ink">Reset instructions generated</p>
              <p className="mt-0.5 text-[11.5px] leading-5 text-muted">
                If an account exists for {email}, a reset link is valid for one hour. In this development environment the
                link is returned directly instead of being emailed.
              </p>
            </div>
          </div>
          {resetToken ? (
            <Button variant="secondary" className="mt-3 w-full" onClick={() => navigate(`/forgot-password?token=${resetToken}`)}>
              Open reset link
            </Button>
          ) : null}
          <Button variant="ghost" className="mt-1 w-full" onClick={() => setSent(false)}>
            Use a different email
          </Button>
        </div>
      ) : (
        <form onSubmit={requestReset} className="space-y-4">
          <FormField label="Account email" htmlFor="email">
            <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.in" />
          </FormField>
          <Button type="submit" variant="primary" className="w-full" loading={busy}>
            Generate reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
