export type Role = "owner" | "administrator" | "manager" | "member";

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  job_title: string;
  avatar_color: string;
  onboarding_complete: boolean;
  created_at: string;
}

export interface Business {
  id: string;
  name: string;
  slug: string;
  website: string;
  email: string;
  phone: string;
  country: string;
  state: string;
  city: string;
  registration_number: string;
  gstin: string;
  industry: string;
  category: string;
  company_size: string;
  year_established: number | null;
  description: string;
  certifications: string[];
  licenses: string[];
  service_regions: string[];
  manufacturing_capacity: string;
  years_experience: number | null;
  previous_projects: { name?: string; client?: string; year?: number }[];
  available_documents: string[];
  growth_objectives: string[];
  onboarding_step: number;
  onboarding_complete: boolean;
  is_demo: boolean;
  plan: string;
  created_at: string;
}

export interface Session {
  user: User;
  business: Business | null;
  role: Role | null;
}

export interface WorkspaceEntry {
  business: Business;
  role: Role;
}

export interface BusinessProfileResponse {
  business: Business;
  role: Role;
  products: CatalogItem[];
  services: CatalogItem[];
  certifications: { id: string; name: string; issuer: string; valid_until: string }[];
  documents: { id: string; name: string; kind: string; size_kb: number }[];
}

export interface CatalogItem {
  id: string;
  name: string;
  description: string;
  category: string;
  target_industry: string;
  keywords: string[];
}

export interface Requirement {
  id: string;
  label: string;
  value: string;
  kind: string;
  mandatory: boolean;
  category: string;
}

export interface MatchDimension {
  key: string;
  label: string;
  score: number;
  weight: number;
  note: string;
}

export interface MatchCheck {
  requirement_id: string;
  label: string;
  requirement: string;
  kind: string;
  mandatory: boolean;
  state: "matched" | "not_matched" | "needs_verification" | "unknown";
  evidence: string;
}

export interface MatchResult {
  id?: string;
  overall: number;
  eligibility: EligibilityState;
  explanation: string;
  missing_information: string[];
  recommendations: string[];
  dimensions: MatchDimension[];
  checks?: MatchCheck[];
  engine: string;
  scored_at?: string;
}

export type EligibilityState = "matched" | "not_matched" | "needs_verification" | "unknown";

export interface Opportunity {
  id: string;
  title: string;
  organization: string;
  category: string;
  industry: string;
  location: string;
  description: string;
  scope_of_work: string;
  deadline: string | null;
  published_at: string | null;
  budget_min: number | null;
  budget_max: number | null;
  currency: string;
  status: string;
  match_score: number;
  eligibility: EligibilityState;
  source_name: string;
  source_url: string;
  last_verified_at: string | null;
  is_demo: boolean;
  archived: boolean;
  created_at: string;
  requirements?: Requirement[];
}

export interface OpportunityDetail extends Opportunity {
  match: MatchResult | null;
  evidence: EvidenceRecord[];
  sources: { id: string; provider: string; url: string; title: string; published_at: string; retrieved_at: string }[];
  proposals: Proposal[];
  activity: { id: string; action: string; at: string; actor: string }[];
}

export interface EvidenceRecord {
  id: string;
  field: string;
  value: string;
  source_url: string;
  quote: string;
  retrieved_at: string;
  status: string;
  provider: string;
  opportunity_id: string | null;
  company_id: string | null;
}

export interface Lead {
  id: string;
  name: string;
  company_name: string;
  company_id: string | null;
  job_title: string;
  email: string;
  phone: string;
  website: string;
  industry: string;
  location: string;
  source: string;
  score: number;
  stage: string;
  estimated_value: number | null;
  currency: string;
  owner_name: string;
  notes: string;
  last_interaction_at: string | null;
  next_follow_up_at: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface LeadDetail extends Lead {
  company: {
    id: string;
    name: string;
    industry: string;
    website: string;
    hq: string;
    size: string;
    description: string;
    signals: { label: string; value: string; source?: string }[];
  } | null;
  interactions: { id: string; kind: string; summary: string; author_name: string; created_at: string }[];
  tasks: Task[];
  proposals: Proposal[];
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  website: string;
  hq: string;
  size: string;
  description: string;
  signals: { label: string; value: string; source?: string }[];
  research_sources: { label: string; url: string }[];
  source: string;
  source_url: string;
  data_confidence: string;
  last_enriched_at: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface CompanyDetail extends Company {
  leads: Lead[];
  opportunities: Opportunity[];
  crustdata_connected: boolean;
}

export interface ProposalSection {
  key: string;
  title: string;
  content: string;
  placeholder: boolean;
}

export interface Proposal {
  id: string;
  title: string;
  opportunity_id: string | null;
  lead_id: string | null;
  company_id: string | null;
  status: string;
  value: number | null;
  currency: string;
  version: number;
  generated_by: string;
  created_by_name: string;
  approved_by_name: string;
  submitted_at: string | null;
  placeholders: string[];
  section_count: number;
  updated_at: string;
  created_at: string;
  sections?: ProposalSection[];
}

export interface ProposalDetail extends Proposal {
  versions: { id: string; version: number; note: string; author_name: string; created_at: string; section_count: number }[];
  opportunity: { id: string; title: string; organization: string; deadline: string } | null;
  lead: { id: string; name: string; company_name: string } | null;
}

export interface Agent {
  id: string;
  key: string;
  name: string;
  description: string;
  status: string;
  provider: string;
  current_task: string;
  last_run_at: string | null;
  total_runs: number;
  success_rate: number | null;
  avg_duration_ms: number | null;
  last_status: string | null;
}

export interface AgentStep {
  name: string;
  status: string;
  detail: string;
  at: string;
  elapsed_ms?: number;
}

export interface AgentRun {
  id: string;
  agent_id: string;
  agent_key: string;
  request: string;
  input: Record<string, unknown>;
  steps: AgentStep[];
  output: Record<string, unknown>;
  evidence: { type?: string; url?: string; title?: string }[];
  status: string;
  error: string;
  duration_ms: number;
  created_at: string;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  trigger: string;
  conditions: { field?: string; operator?: string; value?: string }[];
  actions: { type: string; days?: number; message?: string }[];
  schedule: string;
  status: string;
  executor: string;
  last_run_at: string | null;
  run_count: number;
}

export interface WorkflowRun {
  id: string;
  workflow_id: string;
  workflow_name?: string;
  trigger: string;
  status: string;
  duration_ms: number;
  error: string;
  log: { name: string; status: string; detail: string; at: string }[];
  executor: string;
  created_at: string;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  priority: string;
  due_date: string | null;
  status: string;
  kind: string;
  lead_id: string | null;
  opportunity_id: string | null;
  proposal_id: string | null;
  assignee_name: string;
  completed_at: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  link: string;
  created_at: string;
}

export interface IntegrationField {
  key: string;
  label: string;
  secret: boolean;
  placeholder: string;
  env: string | null;
  value: string;
  masked: string;
  satisfied: boolean;
}

export interface Integration {
  provider: string;
  name: string;
  description: string;
  category: string;
  docs_url: string;
  status: string;
  connected: boolean;
  env_configured: boolean;
  fields: IntegrationField[];
  config: Record<string, unknown>;
  last_success_at: string;
  last_tested_at: string;
  last_error: string;
}

export interface DiscoveryStage {
  key: string;
  label: string;
  status: string;
  detail: string;
}

export interface DiscoveryJob {
  id: string;
  mode: string;
  status: string;
  stage: string;
  progress: number;
  stages: DiscoveryStage[];
  results_count: number;
  error: string;
  source_mode: string;
  params: Record<string, unknown>;
  created_at: string;
  completed_at: string | null;
}

export interface DashboardData {
  greeting_name: string;
  business: { id: string; name: string; is_demo: boolean; plan: string };
  kpis: {
    total_opportunities: number;
    qualified_opportunities: number;
    active_leads: number;
    proposals_created: number;
    pending_follow_ups: number;
    trends: { opportunities: number | null; leads: number | null; proposals: number | null };
  };
  pipeline: { stage: string; key: string; count: number }[];
  recent_opportunities: Opportunity[];
  lead_pipeline: { stage: string; key: string; count: number }[];
  agents: {
    id: string;
    name: string;
    key: string;
    status: string;
    current_task: string;
    last_run_at: string | null;
    last_result: string | null;
    recent_runs: number;
  }[];
  deadlines: { type: string; title: string; date: string; href: string }[];
  activity: { kind: string; title: string; at: string; actor: string }[];
  insights: string[];
  analytics: AnalyticsData;
  onboarding_complete: boolean;
}

export interface AnalyticsData {
  range_days: number;
  totals: {
    opportunities: number;
    discovered_in_range: number;
    qualified: number;
    qualified_percentage: number;
    leads: number;
    proposals: number;
    won_business_value: number | null;
    conversion_rate: number;
    follow_up_completion: number | null;
    avg_response_hours: number | null;
  };
  lead_funnel: { stage: string; count: number }[];
  opportunity_categories: { name: string; value: number }[];
  lead_sources: { name: string; value: number }[];
  proposal_pipeline: { status: string; count: number }[];
  proposal_success_rate: number | null;
  discovery_trend: { week: string; discovered: number; qualified: number }[];
  agent_performance: { agent: string; runs: number; success_rate: number | null; avg_duration_ms: number | null }[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface SearchGroup {
  label: string;
  items: { id: string; title: string; subtitle: string; href: string }[];
}
