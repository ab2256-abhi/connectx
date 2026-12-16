import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import {
  createOrUpdateProfile,
  ensureAnonymousSession,
  fetchProfileByUserId,
  signOutSession,
  touchLastSeen,
} from '../services/authService';
import type { Profile, ToastMessage, UserPreferences } from '../types';

const PREFS_STORAGE_KEY = 'connectx_preferences_v1';

const DEFAULT_PREFS: UserPreferences = {
  browserNotifications: false,
  soundEnabled: true,
  compactMessages: false,
};

function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  preferences: UserPreferences;
  toasts: ToastMessage[];
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
  completeOnboarding: (username: string, avatarUrl?: string | null) => Promise<Profile>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
  clearLocalSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [preferences, setPreferences] = useState<UserPreferences>(loadPreferences);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !user) return;
    const p = await fetchProfileByUserId(user.id);
    setProfile(p);
  }, [user]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const supabase = getSupabaseClient();

    async function bootstrap() {
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data.session?.user ?? null;
        if (!mounted) return;
        setUser(sessionUser);

        if (sessionUser) {
          const existingProfile = await fetchProfileByUserId(sessionUser.id);
          if (!mounted) return;
          setProfile(existingProfile);
          if (existingProfile) {
            touchLastSeen(sessionUser.id).catch(() => undefined);
          }
        }
      } catch (err) {
        console.error('Session initialization failed:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    bootstrap();

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        try {
          const nextProfile = await fetchProfileByUserId(nextUser.id);
          if (mounted) setProfile(nextProfile);
        } catch {
          if (mounted) setProfile(null);
        }
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const completeOnboarding = useCallback(
    async (username: string, avatarUrl?: string | null) => {
      const { user: activeUser } = await ensureAnonymousSession();
      setUser(activeUser);
      const savedProfile = await createOrUpdateProfile(activeUser.id, username, avatarUrl);
      setProfile(savedProfile);
      return savedProfile;
    },
    []
  );

  const logout = useCallback(async () => {
    await signOutSession();
    setUser(null);
    setProfile(null);
  }, []);

  const clearLocalSession = useCallback(async () => {
    await signOutSession();
    try {
      localStorage.removeItem('connectx-auth-token');
      localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setUser(null);
    setProfile(null);
    setPreferences(DEFAULT_PREFS);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        preferences,
        toasts,
        updatePreferences,
        addToast,
        dismissToast,
        completeOnboarding,
        refreshProfile,
        logout,
        clearLocalSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
