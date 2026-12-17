import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { mensajeErrorEnEspanol } from '../lib/errorMessages';
import type { PerfilCliente } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  perfil: PerfilCliente | null;
  isAdmin: boolean;
  loading: boolean;
  refreshPerfil: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [perfil, setPerfil] = useState<PerfilCliente | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  const cargarDatosUsuario = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setPerfil(null);
      setIsAdmin(false);
      return;
    }

    const [{ data: adminRow }, { data: perfilRow }] = await Promise.all([
      supabase
        .from('admins')
        .select('user_id')
        .eq('user_id', currentUser.id)
        .maybeSingle(),
      supabase
        .from('perfiles')
        .select('user_id, nombre, telefono, direccion_habitual, sucursal_preferida_id')
        .eq('user_id', currentUser.id)
        .maybeSingle(),
    ]);

    setIsAdmin(Boolean(adminRow));
    setPerfil((perfilRow as PerfilCliente | null) ?? null);
  }, []);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      await cargarDatosUsuario(data.session?.user ?? null);
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        await cargarDatosUsuario(nextSession?.user ?? null);
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [cargarDatosUsuario]);

  const refreshPerfil = useCallback(async () => {
    await cargarDatosUsuario(user);
  }, [cargarDatosUsuario, user]);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw new Error(mensajeErrorEnEspanol(error, 'No se pudo cerrar la sesión. Intentá nuevamente.'));
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        perfil,
        isAdmin,
        loading,
        refreshPerfil,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}