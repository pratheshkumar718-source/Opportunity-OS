import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/session";
import { LogoMark } from "./logo";

export function ProtectedRoute() {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas">
        <div className="flex flex-col items-center gap-3">
          <LogoMark className="h-9 w-9 animate-pulse" />
          <p className="text-[12.5px] text-muted">Loading your workspace…</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { session, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-canvas" />;
  if (session) return <Navigate to={session.business?.onboarding_complete ? "/app/dashboard" : "/onboarding"} replace />;
  return <Outlet />;
}
