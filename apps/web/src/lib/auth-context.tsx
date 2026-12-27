'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError } from './api';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'CLIENT' | 'PROFESSIONAL' | 'ADMIN';
  phone?: string;
  avatarUrl?: string;
  latitude?: number;
  longitude?: number;
  address?: string;
}

type RegisterData = Parameters<typeof api.register>[0];

interface AuthContextType {
  user: User | null;
  loading: boolean;
  offline: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const refreshUser = async () => {
    if (!api.getToken()) return;
    try {
      setUser(await api.getMe());
      setOffline(false);
    } catch (e) {
      // Si esce solo se l'accesso è scaduto, non se il server è momentaneamente fermo
      if (e instanceof ApiError && e.status === 401) {
        api.setToken(null);
        setUser(null);
      } else setOffline(true);
    }
  };

  useEffect(() => {
    refreshUser().finally(() => setLoading(false));
  }, []);

  const enter = (res: { accessToken: string; user: User }) => {
    api.setToken(res.accessToken);
    setUser(res.user);
    setOffline(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user, loading, offline, refreshUser,
        login: async (email, password) => enter(await api.login(email, password)),
        register: async (data) => enter(await api.register(data)),
        logout: () => {
          api.setToken(null);
          setUser(null);
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

/** Per le pagine riservate: porta al login chi non è entrato. */
export function useRequireUser() {
  const router = useRouter();
  const auth = useAuth();
  useEffect(() => {
    if (!auth.loading && !auth.user && !auth.offline) router.replace(`/login?next=${encodeURIComponent(window.location.pathname.replace('/Jonny', ''))}`);
  }, [auth.loading, auth.user, auth.offline, router]);
  return auth;
}
