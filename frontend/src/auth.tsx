import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, storage, User } from "./api";

type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (email: string, password: string, name: string, genre?: string) => Promise<User>;
  googleSession: (sessionId: string) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<User | null>;
};

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const token = await storage.getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const { data } = await api.get<User>("/auth/me");
      setUser(data);
      setLoading(false);
      return data;
    } catch {
      await storage.clearToken();
      setUser(null);
      setLoading(false);
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post("/auth/login", { email, password });
    await storage.setToken(data.session_token);
    setUser(data.user);
    return data.user as User;
  }, []);

  const register = useCallback(async (email: string, password: string, name: string, genre?: string) => {
    const { data } = await api.post("/auth/register", { email, password, name, genre });
    await storage.setToken(data.session_token);
    setUser(data.user);
    return data.user as User;
  }, []);

  const googleSession = useCallback(async (sessionId: string) => {
    const { data } = await api.post("/auth/google/session", { session_id: sessionId });
    await storage.setToken(data.session_token);
    setUser(data.user);
    return data.user as User;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {}
    await storage.clearToken();
    setUser(null);
  }, []);

  return (
    <AuthCtx.Provider value={{ user, loading, login, register, googleSession, logout, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
