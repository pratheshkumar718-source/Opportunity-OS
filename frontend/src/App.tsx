import { Navigate, Route, Routes } from "react-router-dom";
import { MarketingLayout } from "@/components/marketing/marketing-layout";
import { AppLayout } from "@/components/app/app-layout";
import { ProtectedRoute, PublicOnlyRoute } from "@/components/app/protected-route";

import Landing from "@/pages/marketing/Landing";
import Features from "@/pages/marketing/Features";
import HowItWorks from "@/pages/marketing/HowItWorks";
import Solutions from "@/pages/marketing/Solutions";
import Pricing from "@/pages/marketing/Pricing";
import About from "@/pages/marketing/About";
import Contact from "@/pages/marketing/Contact";
import Legal from "@/pages/marketing/Legal";
import NotFound from "@/pages/marketing/NotFound";

import Login from "@/pages/auth/Login";
import Register from "@/pages/auth/Register";
import ForgotPassword from "@/pages/auth/ForgotPassword";
import Onboarding from "@/pages/onboarding/Onboarding";

import Dashboard from "@/pages/app/Dashboard";
import Discover from "@/pages/app/Discover";
import Opportunities from "@/pages/app/Opportunities";
import OpportunityDetail from "@/pages/app/OpportunityDetail";
import Leads from "@/pages/app/Leads";
import LeadDetail from "@/pages/app/LeadDetail";
import Companies from "@/pages/app/Companies";
import CompanyDetail from "@/pages/app/CompanyDetail";
import Proposals from "@/pages/app/Proposals";
import ProposalDetail from "@/pages/app/ProposalDetail";
import Agents from "@/pages/app/Agents";
import Automation from "@/pages/app/Automation";
import TasksPage from "@/pages/app/Tasks";
import CalendarPage from "@/pages/app/CalendarPage";
import Analytics from "@/pages/app/Analytics";
import Integrations from "@/pages/app/Integrations";
import SettingsPage from "@/pages/app/Settings";

export default function App() {
  return (
    <Routes>
      <Route element={<MarketingLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/features" element={<Features />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/solutions" element={<Solutions />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/privacy" element={<Legal kind="privacy" />} />
        <Route path="/terms" element={<Legal kind="terms" />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/app" element={<AppLayout />}>
          <Route index element={<Navigate to="/app/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="discover" element={<Discover />} />
          <Route path="opportunities" element={<Opportunities />} />
          <Route path="opportunities/:id" element={<OpportunityDetail />} />
          <Route path="leads" element={<Leads />} />
          <Route path="leads/:id" element={<LeadDetail />} />
          <Route path="companies" element={<Companies />} />
          <Route path="companies/:id" element={<CompanyDetail />} />
          <Route path="proposals" element={<Proposals />} />
          <Route path="proposals/:id" element={<ProposalDetail />} />
          <Route path="agents" element={<Agents />} />
          <Route path="automation" element={<Automation />} />
          <Route path="tasks" element={<TasksPage />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="integrations" element={<Integrations />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
