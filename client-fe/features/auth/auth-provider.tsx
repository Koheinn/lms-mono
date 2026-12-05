"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import * as authApi from "@/lib/api/auth";
import { ApiError } from "@/lib/api/errors";
import type { AuthUser, UserProfile } from "@/lib/api/types";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  profile: UserProfile | null;
  isAuthenticated: boolean;
  refreshUser: () => Promise<AuthUser | null>;
  refreshProfile: () => Promise<UserProfile | null>;
  setUser: (user: AuthUser | null) => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const setUser = useCallback((next: AuthUser | null) => {
    setUserState(next);
    setStatus(next ? "authenticated" : "unauthenticated");
    if (!next) {
      setProfile(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authApi.getAuthMe();
      setUser(me);
      return me;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
        return null;
      }
      setUser(null);
      return null;
    }
  }, [setUser]);

  const refreshProfile = useCallback(async () => {
    try {
      const next = await authApi.getProfile();
      setProfile(next);
      setUser(next);
      return next;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setUser(null);
      }
      return null;
    }
  }, [setUser]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await authApi.getAuthMe();
        if (!cancelled) {
          setUser(me);
        }
      } catch {
        if (!cancelled) {
          setUser(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  }, [setUser]);

  const logoutAll = useCallback(async () => {
    try {
      await authApi.logoutAll();
    } finally {
      setUser(null);
    }
  }, [setUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      profile,
      isAuthenticated: status === "authenticated" && user !== null,
      refreshUser,
      refreshProfile,
      setUser,
      logout,
      logoutAll,
    }),
    [
      status,
      user,
      profile,
      refreshUser,
      refreshProfile,
      setUser,
      logout,
      logoutAll,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
