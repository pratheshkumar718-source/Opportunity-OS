import { useState } from "react";
import { CheckCircle2, Mail, MessageSquare, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { post } from "@/lib/api";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", company: "", topic: "Sales", message: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const update = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (form.name.trim().length < 2) next.name = "Please enter your name.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) next.email = "Enter a valid email address.";
    if (form.message.trim().length < 12) next.message = "Tell us a little more (at least 12 characters).";
    setErrors(next);
    if (Object.keys(next).length) return;
    setSubmitting(true);
    try {
      const response = await post<{ detail: string; reference: string }>("/contact", form);
      setSent(true);
      toast.success(`Enquiry recorded · reference ${response.reference}`);
      setForm({ name: "", email: "", company: "", topic: "Sales", message: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Your message could not be recorded.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <section className="border-b border-line py-14 sm:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-8">
          <Badge tone="accent">Contact</Badge>
          <h1 className="mt-4 max-w-[700px] text-[34px] font-semibold leading-[1.1] tracking-[-0.03em] text-ink sm:text-[44px]">
            Tell us what your business development needs.
          </h1>
          <p className="mt-4 max-w-[600px] text-[14.5px] leading-7 text-muted">
            Product questions, integration reviews and rollout planning. Enquiries are recorded in our system with a
            reference you can quote in follow-ups.
          </p>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-5 sm:px-8 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-xl border border-line bg-panel p-6">
            {sent ? (
              <div className="flex flex-col items-center py-12 text-center">
                <span className="grid h-11 w-11 place-items-center rounded-full bg-success/10 text-success">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <h2 className="mt-4 text-[16px] font-semibold text-ink">Your enquiry has been recorded</h2>
                <p className="mt-1 max-w-sm text-[12.5px] leading-6 text-muted">
                  A reference was created for this message. We respond from the address registered for this workspace
                  during business hours.
                </p>
                <Button variant="secondary" className="mt-5" onClick={() => setSent(false)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Your name" htmlFor="name" error={errors.name}>
                    <Input id="name" value={form.name} onChange={(event) => update("name")(event.target.value)} placeholder="Ananya Deshpande" />
                  </FormField>
                  <FormField label="Work email" htmlFor="email" error={errors.email}>
                    <Input id="email" type="email" value={form.email} onChange={(event) => update("email")(event.target.value)} placeholder="you@company.in" />
                  </FormField>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Company" htmlFor="company">
                    <Input id="company" value={form.company} onChange={(event) => update("company")(event.target.value)} placeholder="Northline Electricals" />
                  </FormField>
                  <FormField label="Topic" htmlFor="topic">
                    <select
                      id="topic"
                      value={form.topic}
                      onChange={(event) => update("topic")(event.target.value)}
                      className="field h-9"
                    >
                      {["Sales", "Product question", "Integrations", "Support", "Partnership"].map((topic) => (
                        <option key={topic}>{topic}</option>
                      ))}
                    </select>
                  </FormField>
                </div>
                <FormField label="How can we help?" htmlFor="message" error={errors.message}>
                  <Textarea
                    id="message"
                    value={form.message}
                    onChange={(event) => update("message")(event.target.value)}
                    placeholder="Tell us about your products, the buyers you target and what currently slows your business development down."
                    className="min-h-[140px]"
                  />
                </FormField>
                <div className="flex items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-muted">We do not share contact details with third parties.</p>
                  <Button type="submit" variant="primary" loading={submitting}>
                    <MessageSquare className="h-3.5 w-3.5" /> Send enquiry
                  </Button>
                </div>
              </form>
            )}
          </div>

          <div className="space-y-3">
            {[
              { icon: Mail, title: "Email", body: "Enquiries recorded here are routed to your workspace owner. For account-specific issues, include your workspace name." },
              { icon: ShieldCheck, title: "Data handling", body: "Messages are stored as audit records in the platform database. Do not include API keys or passwords." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-xl border border-line bg-panel p-5">
                  <Icon className="h-4 w-4 text-accent" />
                  <p className="mt-3 text-[13px] font-semibold text-ink">{item.title}</p>
                  <p className="mt-1 text-[12.5px] leading-6 text-muted">{item.body}</p>
                </div>
              );
            })}
            <div className="rounded-xl border border-line bg-canvas/60 p-5">
              <p className="text-[13px] font-semibold text-ink">Prefer to explore first?</p>
              <p className="mt-1 text-[12.5px] leading-6 text-muted">
                Create a workspace and use the labelled sample dataset to evaluate discovery, qualification and proposals
                without connecting any provider.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
