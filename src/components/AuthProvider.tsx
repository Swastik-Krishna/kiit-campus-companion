import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AuthService } from '../services/AuthService';

type AuthState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; user: User | null };

const AuthContext = createContext<AuthState>({ status: 'loading' });

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<AuthState>(() => AuthService.isConfigured
    ? { status: 'loading' }
    : { status: 'ready', user: null });

  useEffect(() => {
    if (!AuthService.isConfigured) return;
    return AuthService.subscribe(
      (user) => setState({ status: 'ready', user }),
      () => setState({ status: 'error' }),
    );
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
