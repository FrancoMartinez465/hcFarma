import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ProductoPublico } from '../types/database';
import { useAuth } from './AuthContext';

export const MAX_POR_PRODUCTO = 2;

export interface CartItem {
  producto: ProductoPublico;
  cantidad: number;
}

interface CartContextValue {
  items: CartItem[];
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (producto: ProductoPublico) => { added: boolean; reason?: string };
  updateQty: (productoId: string, cantidad: number) => void;
  removeItem: (productoId: string) => void;
  clearCart: () => void;
  totalItems: number;
  subtotalEstimado: number;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_PREFIX = 'hcfarma_cart_v2';
const ACTIVITY_PREFIX = 'hcfarma_cart_activity_v1';
const INACTIVITY_LIMIT_MS = 30 * 60 * 1000;

const cartKeyForUser = (userId: string) => `${STORAGE_PREFIX}:${userId}`;
const activityKeyForUser = (userId: string) => `${ACTIVITY_PREFIX}:${userId}`;

const normalizarItems = (raw: unknown): CartItem[] => {
  if (!Array.isArray(raw)) return [];

  return raw
    .map((entry) => {
      const safe = entry as CartItem;
      if (!safe?.producto?.id) return null;

      return {
        producto: safe.producto,
        cantidad: Math.min(Math.max(1, Number(safe.cantidad) || 1), MAX_POR_PRODUCTO),
      };
    })
    .filter((entry): entry is CartItem => Boolean(entry));
};

const leerActividad = (raw: string | null): number | null => {
  if (!raw) return null;
  const ts = Number(raw);
  if (!Number.isFinite(ts) || ts <= 0) return null;
  return ts;
};

export function getPrecioEfectivo(prod: ProductoPublico): number {
  if (
    prod.precio_oferta !== null &&
    prod.precio_oferta >= 0 &&
    prod.precio_oferta < prod.precio
  ) {
    return prod.precio_oferta;
  }
  return prod.precio;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<CartItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activityTick, setActivityTick] = useState(0);

  useEffect(() => {
    if (!user?.id) {
      setItems([]);
      setActivityTick(0);
      setIsOpen(false);
      return;
    }

    const storageKey = cartKeyForUser(user.id);
    const activityKey = activityKeyForUser(user.id);

    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) {
        setItems([]);
        localStorage.removeItem(activityKey);
        return;
      }

      const parsed = normalizarItems(JSON.parse(raw));
      const lastActivity = leerActividad(localStorage.getItem(activityKey));
      const expirado =
        lastActivity !== null && Date.now() - lastActivity >= INACTIVITY_LIMIT_MS;

      if (expirado) {
        localStorage.removeItem(storageKey);
        localStorage.removeItem(activityKey);
        setItems([]);
        return;
      }

      setItems(parsed);

      if (parsed.length > 0 && lastActivity === null) {
        localStorage.setItem(activityKey, Date.now().toString());
        setActivityTick(Date.now());
      }
    } catch {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(activityKey);
      setItems([]);
    }
  }, [user?.id]);

  useEffect(() => {
    if (!user?.id) return;

    const storageKey = cartKeyForUser(user.id);
    const activityKey = activityKeyForUser(user.id);

    if (items.length === 0) {
      localStorage.removeItem(storageKey);
      localStorage.removeItem(activityKey);
      return;
    }

    localStorage.setItem(storageKey, JSON.stringify(items));
  }, [items, user?.id]);

  useEffect(() => {
    if (!user?.id || items.length === 0) return;

    const activityKey = activityKeyForUser(user.id);
    const storageKey = cartKeyForUser(user.id);
    const now = Date.now();
    const lastActivity = leerActividad(localStorage.getItem(activityKey));
    const baseTime = lastActivity ?? now;

    if (lastActivity === null) {
      localStorage.setItem(activityKey, now.toString());
      setActivityTick(now);
    }

    const remaining = INACTIVITY_LIMIT_MS - (now - baseTime);
    if (remaining <= 0) {
      setItems([]);
      localStorage.removeItem(storageKey);
      localStorage.removeItem(activityKey);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setItems([]);
      localStorage.removeItem(storageKey);
      localStorage.removeItem(activityKey);
    }, remaining);

    return () => window.clearTimeout(timeoutId);
  }, [activityTick, items.length, user?.id]);

  const registrarActividad = () => {
    if (!user?.id) return;
    const now = Date.now();
    localStorage.setItem(activityKeyForUser(user.id), now.toString());
    setActivityTick(now);
  };

  const addItem = (producto: ProductoPublico) => {
    let added = false;
    let reason: string | undefined;

    setItems((prev) => {
      const idx = prev.findIndex((i) => i.producto.id === producto.id);
      if (idx === -1) {
        added = true;
        return [...prev, { producto, cantidad: 1 }];
      }
      const actual = prev[idx].cantidad;
      if (actual >= MAX_POR_PRODUCTO) {
        reason = `Máximo ${MAX_POR_PRODUCTO} unidades por producto`;
        return prev;
      }
      added = true;
      const copia = [...prev];
      copia[idx] = { ...copia[idx], cantidad: actual + 1 };
      return copia;
    });

    if (added) {
      registrarActividad();
    }

    return { added, reason };
  };

  const updateQty = (productoId: string, cantidad: number) => {
    if (cantidad <= 0) {
      removeItem(productoId);
      return;
    }

    const clamped = Math.min(cantidad, MAX_POR_PRODUCTO);
    setItems((prev) =>
      prev.map((i) => (i.producto.id === productoId ? { ...i, cantidad: clamped } : i))
    );
    registrarActividad();
  };

  const removeItem = (productoId: string) => {
    setItems((prev) => prev.filter((i) => i.producto.id !== productoId));
    registrarActividad();
  };

  const clearCart = () => {
    setItems([]);
    if (!user?.id) return;
    localStorage.removeItem(cartKeyForUser(user.id));
    localStorage.removeItem(activityKeyForUser(user.id));
  };

  const totalItems = items.reduce((acc, i) => acc + i.cantidad, 0);
  const subtotalEstimado = items.reduce(
    (acc, i) => acc + getPrecioEfectivo(i.producto) * i.cantidad,
    0
  );

  return (
    <CartContext.Provider
      value={{
        items,
        isOpen,
        openCart: () => setIsOpen(true),
        closeCart: () => setIsOpen(false),
        addItem,
        updateQty,
        removeItem,
        clearCart,
        totalItems,
        subtotalEstimado,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart debe usarse dentro de CartProvider');
  return ctx;
}