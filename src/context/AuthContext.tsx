import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { setUnauthorizedHandler } from '@/src/api/client';
import {
  createAccount,
  loginAccount,
  logoutAccount,
  recordLoginDay,
  socialLogin,
} from '@/src/api/apiService';
import type {
  LoginRequest,
  LoginResponse,
  SessionUser,
  SignupRequest,
  SocialLoginRequest,
} from '@/src/domain/types';
import {
  clearSession,
  getRefreshToken,
  loadSession,
  saveSession,
} from '@/src/storage/secureSession';

type SocialSignInResult = {
  needsUsername: boolean;
  registrationToken?: string | null;
  suggestedName?: string | null;
  email?: string | null;
};

type AuthContextValue = {
  user: SessionUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (payload: LoginRequest) => Promise<void>;
  signInWithSocial: (payload: SocialLoginRequest) => Promise<SocialSignInResult>;
  signUp: (payload: SignupRequest) => Promise<{ message?: string; status?: string }>;
  signOut: () => Promise<void>;
  patchUser: (partial: Partial<SessionUser>) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

let lastOpenPingAt = 0;

function pingAppOpen() {
  const now = Date.now();
  if (now - lastOpenPingAt < 2000) return;
  lastOpenPingAt = now;
  recordLoginDay().catch(() => {
    lastOpenPingAt = 0;
  });
}

function sessionFromLogin(response: LoginResponse, email?: string | null): SessionUser {
  if (!response.token || !response.username) {
    throw new Error('Incomplete login response');
  }
  return {
    token: response.token,
    refreshToken: response.refreshToken,
    username: response.username,
    profileName: response.profileName,
    role: response.role,
    authProvider: response.authProvider ?? 'EMAIL',
    email: email ?? response.email ?? undefined,
    avatarUrl: response.avatarUrl ?? null,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const signOut = useCallback(async () => {
    const refreshToken = await getRefreshToken();
    try {
      await logoutAccount(refreshToken);
    } catch {
      // Still clear local session even if network/revoke fails.
    }
    await clearSession();
    setUser(null);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const session = await loadSession();
        if (mounted) setUser(session);
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (!user?.token) return;
    pingAppOpen();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') pingAppOpen();
    });
    return () => sub.remove();
  }, [user?.token]);

  const signIn = useCallback(async (payload: LoginRequest) => {
    const previousRefresh = await getRefreshToken();
    const response = await loginAccount(payload);
    const next = sessionFromLogin(response, payload.email);
    if (previousRefresh && previousRefresh !== next.refreshToken) {
      try {
        await logoutAccount(previousRefresh);
      } catch {
        // New session is already issued; previous refresh revoke is best-effort.
      }
    }
    await saveSession(next);
    setUser(next);
  }, []);

  const signInWithSocial = useCallback(async (payload: SocialLoginRequest) => {
    const response = await socialLogin(payload);
    if (response.needsUsername) {
      return {
        needsUsername: true,
        registrationToken: response.registrationToken,
        suggestedName: response.suggestedName,
        email: response.email,
      };
    }
    const previousRefresh = await getRefreshToken();
    const next = sessionFromLogin(response, response.email);
    if (previousRefresh && previousRefresh !== next.refreshToken) {
      try {
        await logoutAccount(previousRefresh);
      } catch {
        // Best-effort revoke of the previous account session.
      }
    }
    await saveSession(next);
    setUser(next);
    return { needsUsername: false };
  }, []);

  const signUp = useCallback(async (payload: SignupRequest) => {
    return createAccount(payload);
  }, []);

  const patchUser = useCallback(async (partial: Partial<SessionUser>) => {
    setUser((current) => {
      if (!current) return current;
      const next = { ...current, ...partial };
      saveSession(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      isAuthenticated: !!user?.token,
      signIn,
      signInWithSocial,
      signUp,
      signOut,
      patchUser,
    }),
    [user, isLoading, signIn, signInWithSocial, signUp, signOut, patchUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
