import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { ProductoPublico } from '../types/database';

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
const STORAGE_KEY = 'hcfarma_cart_v1';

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
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed: CartItem[] = JSON.parse(raw);
      return parsed.map((entry) => ({
        ...entry,
        cantidad: Math.min(Math.max(1, entry.cantidad), MAX_POR_PRODUCTO),
      }));
    } catch {
      return [];
    }
  });

  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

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
  };

  const removeItem = (productoId: string) => {
    setItems((prev) => prev.filter((i) => i.producto.id !== productoId));
  };

  const clearCart = () => setItems([]);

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