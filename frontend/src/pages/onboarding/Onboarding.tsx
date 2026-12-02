import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Package,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { del, get, post, put } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/session";
import type { BusinessProfileResponse } from "@/lib/types";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { FormField, Input, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ErrorState, Progress, Skeleton } from "@/components/ui/feedback";

const STEPS = [
  { key: 1, label: "Business identity", icon: Building2 },
  { key: 2, label: "Classification", icon: BadgeCheck },
  { key: 3, label: "Products & services", icon: Package },
  { key: 4, label: "Capabilities", icon: FileText },
  { key: 5, label: "Growth objectives", icon: Target },
  { key: 6, label: "Review", icon: CheckCircle2 },
];

const OBJECTIVES = [
  { key: "Find new customers", body: "Private-sector buyers matching your products" },
  { key: "Find government tenders", body: "Public procurement, RFPs and RFQs" },
  { key: "Find private contracts", body: "Rate contracts and supplier agreements" },
  { key: "Expand geographically", body: "New states and service regions" },
  { key: "Find partnerships", body: "Channel, reseller and delivery partners" },
  { key: "Increase sales opportunities", body: "More qualified pipeline per month" },
];

const INDUSTRIES = [
  "Electrical Equipment", "IT Services", "Manufacturing", "Consulting", "Construction",
  "Engineering Services", "Logistics", "Healthcare", "Textiles", "Renewable Energy", "Agriculture", "Other",
];

const COMPLETED_KEY = "oos.onboarding.completed";

export default function Onboarding() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { reload, session } = useAuth();
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<Record<string, string>>({});
  const [product, setProduct] = useState({ name: "", description: "", category: "", target_industry: "", keywords: "" });
  const [certification, setCertification] = useState("");
  const [objectives, setObjectives] = useState<string[]>([]);

  const profile = useQuery({
    queryKey: ["business-profile"],
    queryFn: () => get<BusinessProfileResponse>("/businesses/me"),
  });

  useEffect(() => {
    if (!profile.data) return;
    const business = profile.data.business;
    setForm({
      name: business.name ?? "",
      website: business.website ?? "",
      email: business.email ?? "",
      phone: business.phone ?? "",
      country: business.country ?? "India",
      state: business.state ?? "",
      city: business.city ?? "",
      registration_number: business.registration_number ?? "",
      gstin: business.gstin ?? "",
      industry: business.industry ?? "",
      category: business.category ?? "",
      company_size: business.company_size ?? "",
      year_established: business.year_established ? String(business.year_established) : "",
      description: business.description ?? "",
      years_experience: business.years_experience ? String(business.years_experience) : "",
      manufacturing_capacity: business.manufacturing_capacity ?? "",
      service_regions: (business.service_regions ?? []).join(", "),
      licenses: (business.licenses ?? []).join(", "),
      available_documents: (business.available_documents ?? []).join(", "),
    });
    setObjectives(business.growth_objectives ?? []);
    setStep(Math.min(6, Math.max(1, business.onboarding_step || 1)));
  }, [profile.data]);

  const saveProfile = useMutation({
    mutationFn: (payload: Record<string, unknown>) => put("/businesses/me", payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["business-profile"] });
    },
  });

  const addProduct = useMutation({
    mutationFn: (kind: "products" | "services") =>
      post(`/businesses/${kind}`, {
        name: product.name,
        description: product.description,
        category: product.category,
        target_industry: product.target_industry,
        keywords: product.keywords.split(",").map((value) => value.trim()).filter(Boolean),
      }),
    onSuccess: () => {
      setProduct({ name: "", description: "", category: "", target_industry: "", keywords: "" });
      void queryClient.invalidateQueries({ queryKey: ["business-profile"] });
      toast.success("Item added to your profile");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not add item"),
  });

  const removeItem = useMutation({
    mutationFn: ({ kind, id }: { kind: "products" | "services"; id: string }) => del(`/businesses/${kind}/${id}`),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["business-profile"] }),
  });

  const addCertification = useMutation({
    mutationFn: (name: string) => post("/businesses/certifications", { name }),
    onSuccess: () => {
      setCertification("");
      void queryClient.invalidateQueries({ queryKey: ["business-profile"] });
      toast.success("Certification recorded");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not add certification"),
  });

  const update = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const payloadForStep = (nextStep: number) => ({
    name: form.name || undefined,
    website: form.website,
    email: form.email,
    phone: form.phone,
    country: form.country,
    state: form.state,
    city: form.city,
    registration_number: form.registration_number,
    gstin: form.gstin,
    industry: form.industry,
    category: form.category,
    company_size: form.company_size,
    year_established: form.year_established ? Number(form.year_established) : undefined,
    description: form.description,
    years_experience: form.years_experience ? Number(form.years_experience) : undefined,
    manufacturing_capacity: form.manufacturing_capacity,
    service_regions: form.service_regions.split(",").map((value) => value.trim()).filter(Boolean),
    licenses: form.licenses.split(",").map((value) => value.trim()).filter(Boolean),
    available_documents: form.available_documents.split(",").map((value) => value.trim()).filter(Boolean),
    growth_objectives: objectives,
    onboarding_step: nextStep,
  });

  async function next() {
    if (step === 1 && !form.name.trim()) {
      toast.error("Business name is required.");
      return;
    }
    if (step === 2 && !form.industry) {
      toast.error("Select an industry to continue.");
      return;
    }
    const nextStep = Math.min(6, step + 1);
    try {
      await saveProfile.mutateAsync(payloadForStep(nextStep));
      setStep(nextStep);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save progress");
    }
  }

  async function saveDraft() {
    try {
      await saveProfile.mutateAsync(payloadForStep(step));
      toast.success("Progress saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save progress");
    }
  }

  async function finish() {
    try {
      await saveProfile.mutateAsync({ ...payloadForStep(6), onboarding_complete: true });
      window.sessionStorage.setItem(COMPLETED_KEY, "1");
      await reload();
      void queryClient.invalidateQueries();
      toast.success("Business profile complete");
      navigate("/app/dashboard", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete onboarding");
    }
  }

  const business = profile.data?.business;
  const products = profile.data?.products ?? [];
  const services = profile.data?.services ?? [];
  const certifications = business?.certifications ?? [];

  const completion = useMemo(() => {
    const checks = [
      Boolean(form.name && form.industry),
      Boolean(form.description),
      products.length + services.length > 0,
      certifications.length > 0,
      objectives.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form.name, form.industry, form.description, products.length, services.length, certifications.length, objectives.length]);

  if (profile.isLoading) {
    return (
      <div className="mx-auto max-w-[1040px] px-5 py-10">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="mt-6 h-[420px] w-full" />
      </div>
    );
  }

  if (profile.isError) {
    return <ErrorState message={profile.error instanceof Error ? profile.error.message : "Could not load your profile."} onRetry={() => profile.refetch()} />;
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex h-[60px] max-w-[1080px] items-center justify-between px-5 sm:px-8">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden text-[11.5px] text-muted sm:inline">Step {step} of 6</span>
            <Button variant="ghost" size="sm" onClick={saveDraft} loading={saveProfile.isPending}>
              Save and exit
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1080px] px-5 py-8 sm:px-8">
        <div className="mb-6">
          <p className="label-caps">Business setup</p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.03em] text-ink">Configure your business profile</h1>
          <p className="mt-1.5 max-w-[620px] text-[13px] leading-6 text-muted">
            This profile is the source of truth for discovery, qualification and proposal drafts. You can edit every field
            later in Settings.
          </p>
          <div className="mt-4 flex items-center gap-3">
            <Progress value={(step / 6) * 100} className="max-w-[280px]" />
            <span className="text-[11px] text-muted">{completion}% profile complete</span>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[220px_1fr]">
          <nav aria-label="Setup steps" className="hidden lg:block">
            <ol className="space-y-1">
              {STEPS.map((item) => {
                const Icon = item.icon;
                const done = item.key < step;
                const active = item.key === step;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setStep(item.key)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[12.5px] transition-colors",
                        active ? "bg-panel font-medium text-ink shadow-card" : "text-muted hover:bg-panel/70 hover:text-ink",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-6 w-6 shrink-0 place-items-center rounded-md border",
                          done ? "border-success/30 bg-success/10 text-success" : active ? "border-accent/30 bg-accent/10 text-accent" : "border-line bg-panel text-muted",
                        )}
                      >
                        {done ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                      </span>
                      {item.label}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="surface">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-[14.5px] font-semibold text-ink">{STEPS[step - 1].label}</h2>
              <p className="mt-0.5 text-[12px] text-muted">
                {step === 1 && "Legal identity and contact details used on proposals."}
                {step === 2 && "How your business is classified for matching."}
                {step === 3 && "What you sell, and the keywords discovery should look for."}
                {step === 4 && "Certifications, licences and capacity that support eligibility."}
                {step === 5 && "What you want this workspace to achieve."}
                {step === 6 && "Confirm the profile before entering the workspace."}
              </p>
            </div>

            <div className="px-5 py-5">
              {step === 1 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Business name" htmlFor="name" className="sm:col-span-2">
                    <Input id="name" value={form.name ?? ""} onChange={(event) => update("name", event.target.value)} />
                  </FormField>
                  <FormField label="Website" htmlFor="website">
                    <Input id="website" value={form.website ?? ""} onChange={(event) => update("website", event.target.value)} placeholder="https://company.in" />
                  </FormField>
                  <FormField label="Business email" htmlFor="bemail">
                    <Input id="bemail" type="email" value={form.email ?? ""} onChange={(event) => update("email", event.target.value)} placeholder="sales@company.in" />
                  </FormField>
                  <FormField label="Business phone" htmlFor="phone">
                    <Input id="phone" value={form.phone ?? ""} onChange={(event) => update("phone", event.target.value)} placeholder="+91 ..." />
                  </FormField>
                  <FormField label="Country" htmlFor="country">
                    <Input id="country" value={form.country ?? ""} onChange={(event) => update("country", event.target.value)} />
                  </FormField>
                  <FormField label="State" htmlFor="state">
                    <Input id="state" value={form.state ?? ""} onChange={(event) => update("state", event.target.value)} placeholder="Maharashtra" />
                  </FormField>
                  <FormField label="City" htmlFor="city">
                    <Input id="city" value={form.city ?? ""} onChange={(event) => update("city", event.target.value)} placeholder="Pune" />
                  </FormField>
                  <FormField label="Registration number" htmlFor="reg" hint="Optional">
                    <Input id="reg" value={form.registration_number ?? ""} onChange={(event) => update("registration_number", event.target.value)} placeholder="CIN / Udyam / LLPIN" />
                  </FormField>
                  <FormField label="GSTIN" htmlFor="gstin" hint="Optional">
                    <Input id="gstin" value={form.gstin ?? ""} onChange={(event) => update("gstin", event.target.value)} />
                  </FormField>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField label="Industry" htmlFor="industry">
                    <select id="industry" className="field h-9" value={form.industry ?? ""} onChange={(event) => update("industry", event.target.value)}>
                      <option value="">Select an industry</option>
                      {INDUSTRIES.map((industry) => (
                        <option key={industry} value={industry}>{industry}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Business category" htmlFor="category">
                    <select id="category" className="field h-9" value={form.category ?? ""} onChange={(event) => update("category", event.target.value)}>
                      <option value="">Select a category</option>
                      {["Manufacturer", "Service Provider", "Trader", "Distributor", "Consultancy", "Contractor"].map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Company size" htmlFor="size">
                    <select id="size" className="field h-9" value={form.company_size ?? ""} onChange={(event) => update("company_size", event.target.value)}>
                      <option value="">Select team size</option>
                      {["1-10", "11-50", "51-200", "201-500", "500-1000", "1000+"].map((item) => (
                        <option key={item} value={item}>{item} employees</option>
                      ))}
                    </select>
                  </FormField>
                  <FormField label="Year established" htmlFor="year">
                    <Input id="year" inputMode="numeric" value={form.year_established ?? ""} onChange={(event) => update("year_established", event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="2016" />
                  </FormField>
                  <FormField label="Business description" htmlFor="description" className="sm:col-span-2" hint="Used by matching and proposals">
                    <Textarea id="description" value={form.description ?? ""} onChange={(event) => update("description", event.target.value)} placeholder="What you make or deliver, for whom, and what makes you competitive." />
                  </FormField>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="space-y-5">
                  <div className="rounded-lg border border-line bg-canvas/50 p-4">
                    <p className="text-[12.5px] font-medium text-ink">Add a product or service</p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <Input placeholder="Name" value={product.name} onChange={(event) => setProduct({ ...product, name: event.target.value })} />
                      <Input placeholder="Category" value={product.category} onChange={(event) => setProduct({ ...product, category: event.target.value })} />
                      <Input placeholder="Target industry" value={product.target_industry} onChange={(event) => setProduct({ ...product, target_industry: event.target.value })} />
                      <Input placeholder="Keywords (comma separated)" value={product.keywords} onChange={(event) => setProduct({ ...product, keywords: event.target.value })} />
                      <Textarea className="sm:col-span-2" placeholder="Short description" value={product.description} onChange={(event) => setProduct({ ...product, description: event.target.value })} />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="primary" disabled={!product.name.trim()} loading={addProduct.isPending} onClick={() => addProduct.mutate("products")}>
                        <Plus className="h-3.5 w-3.5" /> Add product
                      </Button>
                      <Button size="sm" variant="secondary" disabled={!product.name.trim()} onClick={() => addProduct.mutate("services")}>
                        <Plus className="h-3.5 w-3.5" /> Add service
                      </Button>
                    </div>
                  </div>

                  {[["Products", products, "products"], ["Services", services, "services"]].map(([label, items, kind]) => {
                    const list = items as BusinessProfileResponse["products"];
                    return (
                      <div key={label as string}>
                        <p className="label-caps mb-2">{label as string} · {list.length}</p>
                        {list.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[12px] text-muted">
                            No {String(label).toLowerCase()} added yet.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {list.map((item) => (
                              <div key={item.id} className="flex items-start gap-3 rounded-lg border border-line bg-panel px-3 py-2.5">
                                <div className="min-w-0 flex-1">
                                  <p className="text-[12.5px] font-medium text-ink">{item.name}</p>
                                  <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-5 text-muted">{item.description || "No description"}</p>
                                  {item.keywords.length ? (
                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                      {item.keywords.slice(0, 5).map((keyword) => (
                                        <Badge key={keyword}>{keyword}</Badge>
                                      ))}
                                    </div>
                                  ) : null}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeItem.mutate({ kind: kind as "products" | "services", id: item.id })}
                                  className="rounded p-1 text-muted hover:bg-danger/10 hover:text-danger"
                                  aria-label={`Remove ${item.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {step === 4 ? (
                <div className="space-y-5">
                  <div>
                    <p className="label-caps mb-2">Certifications</p>
                    <div className="flex gap-2">
                      <Input placeholder="e.g. ISO 9001:2015" value={certification} onChange={(event) => setCertification(event.target.value)} />
                      <Button
                        variant="secondary"
                        disabled={!certification.trim()}
                        loading={addCertification.isPending}
                        onClick={() => addCertification.mutate(certification.trim())}
                      >
                        Add
                      </Button>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {certifications.length === 0 ? (
                        <p className="text-[11.5px] text-muted">No certifications recorded. Mandatory certification checks cannot be satisfied without them.</p>
                      ) : (
                        certifications.map((certificationName) => (
                          <Badge key={certificationName} tone="accent">{certificationName}</Badge>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="Years of experience" htmlFor="experience">
                      <Input id="experience" inputMode="numeric" value={form.years_experience ?? ""} onChange={(event) => update("years_experience", event.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="14" />
                    </FormField>
                    <FormField label="Service regions" htmlFor="regions" hint="Comma separated">
                      <Input id="regions" value={form.service_regions ?? ""} onChange={(event) => update("service_regions", event.target.value)} placeholder="Maharashtra, Gujarat" />
                    </FormField>
                    <FormField label="Licences" htmlFor="licences" hint="Comma separated">
                      <Input id="licences" value={form.licenses ?? ""} onChange={(event) => update("licenses", event.target.value)} placeholder="Electrical Contractor Licence" />
                    </FormField>
                    <FormField label="Manufacturing / service capacity" htmlFor="capacity">
                      <Input id="capacity" value={form.manufacturing_capacity ?? ""} onChange={(event) => update("manufacturing_capacity", event.target.value)} placeholder="4,000 units per year" />
                    </FormField>
                    <FormField label="Available documents" htmlFor="documents" hint="Comma separated" className="sm:col-span-2">
                      <Input id="documents" value={form.available_documents ?? ""} onChange={(event) => update("available_documents", event.target.value)} placeholder="GST registration, ISO certificate, Company profile" />
                    </FormField>
                  </div>
                  <div className="rounded-lg border border-line bg-canvas/50 p-3 text-[11.5px] leading-5 text-muted">
                    Only record credentials and documents you actually hold. Qualification reads these values directly, and
                    proposals cite them as evidence.
                  </div>
                </div>
              ) : null}

              {step === 5 ? (
                <div>
                  <p className="text-[12.5px] text-muted">Select everything that applies. These objectives shape discovery defaults and dashboard insights.</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {OBJECTIVES.map((objective) => {
                      const active = objectives.includes(objective.key);
                      return (
                        <button
                          key={objective.key}
                          type="button"
                          onClick={() =>
                            setObjectives((current) =>
                              current.includes(objective.key)
                                ? current.filter((item) => item !== objective.key)
                                : [...current, objective.key],
                            )
                          }
                          className={cn(
                            "flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors",
                            active ? "border-accent/40 bg-accent/[0.05]" : "border-line bg-panel hover:bg-canvas",
                          )}
                          aria-pressed={active}
                        >
                          <span className={cn("mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border", active ? "border-accent bg-accent text-white" : "border-line bg-panel")}>
                            {active ? <Check className="h-2.5 w-2.5" /> : null}
                          </span>
                          <span>
                            <span className="block text-[12.5px] font-medium text-ink">{objective.key}</span>
                            <span className="block text-[11.5px] text-muted">{objective.body}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {step === 6 ? (
                <div className="space-y-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    {[
                      { label: "Business", value: form.name },
                      { label: "Industry", value: form.industry },
                      { label: "Category", value: form.category },
                      { label: "Location", value: [form.city, form.state, form.country].filter(Boolean).join(", ") },
                      { label: "Website", value: form.website },
                      { label: "Contact", value: [form.email, form.phone].filter(Boolean).join(" · ") },
                      { label: "Team size", value: form.company_size },
                      { label: "Experience", value: form.years_experience ? `${form.years_experience} years` : "" },
                    ].map((item) => (
                      <div key={item.label} className="rounded-lg border border-line bg-canvas/40 px-3 py-2">
                        <p className="text-[10px] uppercase tracking-[0.07em] text-muted">{item.label}</p>
                        <p className="mt-0.5 text-[12.5px] font-medium text-ink">{item.value || "Not provided"}</p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <p className="label-caps mb-1.5">Description</p>
                    <p className="text-[12.5px] leading-6 text-ink">{form.description || "Not provided"}</p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { label: "Products & services", value: products.length + services.length },
                      { label: "Certifications", value: certifications.length },
                      { label: "Objectives", value: objectives.length },
                    ].map((item) => (
                      <div key={item.label} className="rounded-lg border border-line px-3 py-2.5 text-center">
                        <p className="text-[19px] font-semibold text-ink">{item.value}</p>
                        <p className="text-[10.5px] text-muted">{item.label}</p>
                      </div>
                    ))}
                  </div>

                  {objectives.length ? (
                    <div>
                      <p className="label-caps mb-1.5">Growth objectives</p>
                      <div className="flex flex-wrap gap-1.5">
                        {objectives.map((objective) => <Badge key={objective} tone="accent">{objective}</Badge>)}
                      </div>
                    </div>
                  ) : null}

                  <div className="rounded-lg border border-warning/25 bg-warning/[0.05] p-3 text-[11.5px] leading-5 text-muted">
                    Eligibility checks are only as strong as this profile. Certifications you have not recorded will be treated
                    as missing during qualification.
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5">
              <Button variant="ghost" size="sm" disabled={step === 1} onClick={() => setStep((value) => Math.max(1, value - 1))}>
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </Button>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={saveDraft} loading={saveProfile.isPending}>
                  Save draft
                </Button>
                {step < 6 ? (
                  <Button variant="primary" size="sm" onClick={next} loading={saveProfile.isPending}>
                    Continue <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" onClick={finish} loading={saveProfile.isPending}>
                    Enter workspace <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {session?.business?.onboarding_complete ? (
          <p className="mt-4 text-center text-[11.5px] text-muted">
            Profile already complete.{" "}
            <Link to="/app/dashboard" className="text-accent hover:underline">Return to dashboard</Link>
          </p>
        ) : null}
      </div>
    </div>
  );
}
