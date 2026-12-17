import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '../lib/supabase';
import type { Sucursal } from '../types/database';
import { useAuth } from './AuthContext';

interface SucursalContextValue {
  sucursales: Sucursal[];
  sucursalActiva: Sucursal | null;
  loading: boolean;
  selectSucursal: (sucursalId: string) => Promise<void>;
}

const SucursalContext = createContext<SucursalContextValue | null>(null);
const STORAGE_KEY = 'hcfarma_sucursal_id';

export function SucursalProvider({ children }: { children: ReactNode }) {
  const { user, perfil, refreshPerfil } = useAuth();
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [sucursalActiva, setSucursalActiva] = useState<Sucursal | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function fetchSucursales() {
      const { data, error } = await supabase
        .from('sucursales')
        .select('*')
        .eq('activa', true)
        .order('nombre', { ascending: true });

      if (!mounted) return;

      if (error || !data || data.length === 0) {
        setSucursales([]);
        setSucursalActiva(null);
        setLoading(false);
        return;
      }

      const lista = data as Sucursal[];
      setSucursales(lista);

      const savedId =
        perfil?.sucursal_preferida_id || localStorage.getItem(STORAGE_KEY);
      const encontrada =
        lista.find((s) => s.id === savedId) ||
        lista.find((s) => s.slug === 'gandhi') ||
        lista[0];

      setSucursalActiva(encontrada);
      setLoading(false);
    }

    fetchSucursales();
    return () => {
      mounted = false;
    };
  }, [perfil?.sucursal_preferida_id]);

  const selectSucursal = useCallback(
    async (sucursalId: string) => {
      const elegida = sucursales.find((s) => s.id === sucursalId);
      if (!elegida) return;

      setSucursalActiva(elegida);
      localStorage.setItem(STORAGE_KEY, elegida.id);

      if (user) {
        await supabase.from('perfiles').upsert(
          {
            user_id: user.id,
            nombre: perfil?.nombre || user.email?.split('@')[0] || 'Cliente',
            sucursal_preferida_id: elegida.id,
          },
          { onConflict: 'user_id' }
        );
        await refreshPerfil();
      }
    },
    [sucursales, user, perfil?.nombre, refreshPerfil]
  );

  return (
    <SucursalContext.Provider
      value={{
        sucursales,
        sucursalActiva,
        loading,
        selectSucursal,
      }}
    >
      {children}
    </SucursalContext.Provider>
  );
}

export function useSucursal() {
  const ctx = useContext(SucursalContext);
  if (!ctx) throw new Error('useSucursal debe usarse dentro de SucursalProvider');
  return ctx;
}