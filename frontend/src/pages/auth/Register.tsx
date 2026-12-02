import { Link, useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "./AuthLayout";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";
import { useAuth } from "@/lib/session";

const schema = z.object({
  full_name: z.string().min(2, "Enter your full name."),
  business_name: z.string().min(2, "Enter your business name."),
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  terms: z.literal(true, { errorMap: () => ({ message: "Accept the terms to continue." }) }),
});

type FormValues = z.infer<typeof schema>;

export default function Register() {
  const navigate = useNavigate();
  const { register: createAccount } = useAuth();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { full_name: "", business_name: "", email: "", password: "" },
  });

  async function onSubmit(values: FormValues) {
    try {
      await createAccount({
        full_name: values.full_name,
        business_name: values.business_name,
        email: values.email,
        password: values.password,
      });
      toast.success("Workspace created. Let's set up your business profile.");
      navigate("/onboarding", { replace: true });
    } catch (error) {
      form.setError("email", { message: error instanceof Error ? error.message : "Registration failed." });
    }
  }

  return (
    <AuthLayout
      title="Create your workspace"
      subtitle="Start with the facts about your business. Everything else builds on them."
      sideTitle="A business profile that does real work."
      sidePoints={[
        "Products, certifications and coverage saved once",
        "Discovery and scoring read from the same profile",
        "Proposals use only recorded facts, never invented ones",
      ]}
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-accent hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField label="Full name" htmlFor="full_name" error={form.formState.errors.full_name?.message}>
          <Input id="full_name" autoComplete="name" placeholder="Ananya Deshpande" {...form.register("full_name")} />
        </FormField>
        <FormField label="Business name" htmlFor="business_name" error={form.formState.errors.business_name?.message}>
          <Input id="business_name" placeholder="Northline Electricals" {...form.register("business_name")} />
        </FormField>
        <FormField label="Work email" htmlFor="email" error={form.formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="you@company.in" {...form.register("email")} />
        </FormField>
        <FormField label="Password" htmlFor="password" hint="8 characters minimum" error={form.formState.errors.password?.message}>
          <Input id="password" type="password" autoComplete="new-password" placeholder="Create a password" {...form.register("password")} />
        </FormField>
        <label className="flex items-start gap-2 text-[12px] leading-5 text-muted">
          <input type="checkbox" className="mt-0.5 h-3.5 w-3.5 rounded border-line" {...form.register("terms")} />
          <span>
            I agree to the{" "}
            <Link to="/terms" className="text-accent hover:underline">terms of service</Link> and{" "}
            <Link to="/privacy" className="text-accent hover:underline">privacy policy</Link>.
          </span>
        </label>
        {form.formState.errors.terms?.message ? (
          <p className="text-[11.5px] text-danger">{form.formState.errors.terms.message}</p>
        ) : null}
        <Button type="submit" variant="primary" className="w-full" loading={form.formState.isSubmitting}>
          Create workspace <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </AuthLayout>
  );
}
