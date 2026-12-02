import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "./AuthLayout";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { useAuth } from "@/lib/session";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

type FormValues = z.infer<typeof schema>;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const destination = (state: unknown) =>
    (state as { from?: string } | null)?.from && (state as { from?: string }).from !== "/login"
      ? (state as { from: string }).from
      : "/app/dashboard";

  async function onSubmit(values: FormValues) {
    try {
      const session = await login(values.email, values.password);
      toast.success(`Welcome back, ${session.user.full_name.split(" ")[0]}`);
      navigate(session.business?.onboarding_complete ? destination(location.state) : "/onboarding", { replace: true });
    } catch (error) {
      form.setError("password", { message: error instanceof Error ? error.message : "Sign in failed." });
    }
  }

  async function demoLogin() {
    setDemoLoading(true);
    try {
      const session = await login("demo@opportunityos.in", "Demo@12345");
      toast.success("Signed in to the sample workspace");
      navigate(session.business?.onboarding_complete ? "/app/dashboard" : "/onboarding", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Demo sign in failed.");
    } finally {
      setDemoLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in to your workspace"
      subtitle="Continue from where your business development left off."
      sideTitle="Run business development like an operation."
      sidePoints={[
        "One pipeline from discovery to submitted proposal",
        "Eligibility enforced with deterministic rules",
        "Agent runs with complete execution history",
      ]}
      footer={
        <>
          New to OpportunityOS?{" "}
          <Link to="/register" className="font-medium text-accent hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField label="Work email" htmlFor="email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.in" {...form.register("email")} />
        </FormField>
        <FormField label="Password" htmlFor="password" error={form.formState.errors.password?.message}>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Your password"
              className="pr-9"
              {...form.register("password")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-ink"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </FormField>
        <div className="flex items-center justify-between">
          <Link to="/forgot-password" className="text-[12px] font-medium text-accent hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" variant="primary" className="w-full" loading={form.formState.isSubmitting}>
          Sign in <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] text-muted">or</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <Button variant="secondary" className="w-full" onClick={demoLogin} loading={demoLoading}>
        Explore the demo workspace
      </Button>
      <p className="mt-2 text-center text-[11px] leading-4 text-muted">
        Signed-in demo uses a sample workspace with clearly labelled synthetic records.
      </p>
    </AuthLayout>
  );
}
