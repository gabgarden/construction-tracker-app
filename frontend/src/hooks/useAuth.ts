import { useCallback, useEffect, useState } from 'react';
import { authService, AuthUser } from '../services/apiServices';

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkSession = useCallback(async () => {
    setLoading(true);
    try {
      const me = await authService.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const login = async (email: string, password: string) => {
    setError(null);
    try {
      const u = await authService.login(email, password);
      setUser(u);
    } catch (e: any) {
      setError(e.message ?? 'Falha ao entrar');
      throw e;
    }
  };

  const register = async (name: string, email: string, password: string) => {
    setError(null);
    try {
      const u = await authService.register(name, email, password);
      setUser(u);
    } catch (e: any) {
      setError(e.message ?? 'Falha ao cadastrar');
      throw e;
    }
  };

  const logout = async () => {
    await authService.logout();
    setUser(null);
  };

  return { user, loading, error, login, register, logout };
}
