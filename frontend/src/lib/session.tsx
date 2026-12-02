import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError, get, post, put, setWorkspaceId } from "./api";
import type { Session, WorkspaceEntry } from "./types";

interface AuthValue {
  session: Session | null;
  workspaces: WorkspaceEntry[];
  loading: boolean;
  login: (email: string, password: string) => Promise<Session>;
  register: (payload: { full_name: string; email: string; password: string; business_name: string }) => Promise<Session>;
  logout: () => Promise<void>;
  reload: () => Promise<Session | null>;
  switchWorkspace: (businessId: string) => Promise<void>;
  updateProfile: (payload: { full_name?: string; phone?: string; job_title?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const loadWorkspaces = useCallback(async () => {
    try {
      const data = await get<{ items: WorkspaceEntry[] }>("/auth/workspaces");
      setWorkspaces(data.items);
      if (data.items.length) {
        const stored = window.localStorage.getItem("oos.workspace");
        const match = data.items.find((entry) => entry.business.id === stored);
        const chosen = match ?? data.items[0];
        setWorkspaceId(chosen.business.id);
      }
    } catch {
      setWorkspaces([]);
    }
  }, []);

  const reload = useCallback(async () => {
    try {
      const data = await get<Session>("/auth/me");
      setSession(data);
      if (data.business) setWorkspaceId(data.business.id);
      await loadWorkspaces();
      return data;
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        console.error(error);
      }
      setSession(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [loadWorkspaces]);

  useEffect(() => {
    void reload();
    const onUnauthorized = () => setSession(null);
    window.addEventListener("oos:unauthorized", onUnauthorized);
    return () => window.removeEventListener("oos:unauthorized", onUnauthorized);
  }, [reload]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await post<Session>("/auth/login", { email, password });
    if (data.business) setWorkspaceId(data.business.id);
    queryClient.clear();
    setSession({ user: data.user, business: data.business, role: data.role });
    await loadWorkspaces();
    return data;
  }, [loadWorkspaces, queryClient]);

  const register = useCallback(async (payload: { full_name: string; email: string; password: string; business_name: string }) => {
    const data = await post<Session>("/auth/register", payload);
    if (data.business) setWorkspaceId(data.business.id);
    queryClient.clear();
    setSession({ user: data.user, business: data.business, role: data.role });
    await loadWorkspaces();
    return data;
  }, [loadWorkspaces, queryClient]);

  const logout = useCallback(async () => {
    await post("/auth/logout");
    queryClient.clear();
    setSession(null);
    setWorkspaceId(null);
  }, [queryClient]);

  const switchWorkspace = useCallback(async (businessId: string) => {
    setWorkspaceId(businessId);
    const data = await get<Session>("/auth/me");
    setSession(data);
    queryClient.clear();
  }, [queryClient]);

  const updateProfile = useCallback(async (payload: { full_name?: string; phone?: string; job_title?: string }) => {
    await put("/auth/profile", payload);
    await reload();
  }, [reload]);

  const value = useMemo<AuthValue>(
    () => ({ session, workspaces, loading, login, register, logout, reload, switchWorkspace, updateProfile }),
    [session, workspaces, loading, login, register, logout, reload, switchWorkspace, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
