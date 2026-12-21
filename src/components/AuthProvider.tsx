"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { apiRequest, setCsrf } from "@/lib/api";
import type { PlatformRole } from "@/lib/roles";
export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  platformRole: PlatformRole;
};
type Context = {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};
const AuthContext = createContext<Context | null>(null);
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      const result = await apiRequest<{ user: AuthUser | null; csrf: string }>(
        "/api/session",
      );
      setCsrf(result.csrf);
      setUser(result.user);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Session unavailable");
    } finally {
      setLoading(false);
    }
  }, []);
  // Initialize from the remote session; updates happen after the request settles.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    const expire = () => {
      setUser(null);
    };
    window.addEventListener("orion:session-expired", expire);
    return () => window.removeEventListener("orion:session-expired", expire);
  }, [refresh]);
  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        refresh,
        login: async (email, password) => {
          const result = await apiRequest<{ user: AuthUser; csrf: string }>(
            "/api/login",
            { method: "POST", body: JSON.stringify({ email, password }) },
          );
          setCsrf(result.csrf);
          setUser(result.user);
        },
        logout: async () => {
          await apiRequest("/api/logout", { method: "POST" });
          setUser(null);
          setCsrf(null);
          await refresh();
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is required");
  return value;
}
