import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WishlistItem } from '../types';
import { generateId } from '../utils/format';

interface WishlistState {
  items: WishlistItem[];
  addItem: (item: Omit<WishlistItem, 'id' | 'purchased' | 'createdAt'>) => void;
  updateItem: (id: string, updates: Partial<WishlistItem>) => void;
  deleteItem: (id: string) => void;
  markPurchased: (id: string) => void;
  getActiveItems: () => WishlistItem[];
  getPurchasedItems: () => WishlistItem[];
  getTotalWishlistValue: () => number;
}

export const useWishlistStore = create<WishlistState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        const newItem: WishlistItem = {
          ...item,
          id: generateId(),
          purchased: false,
          createdAt: Date.now(),
        };
        set((state) => ({
          items: [newItem, ...state.items],
        }));
      },

      updateItem: (id, updates) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, ...updates } : item
          ),
        }));
      },

      deleteItem: (id) => {
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        }));
      },

      markPurchased: (id) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id ? { ...item, purchased: true } : item
          ),
        }));
      },

      getActiveItems: () => get().items.filter((item) => !item.purchased),
      getPurchasedItems: () => get().items.filter((item) => item.purchased),
      getTotalWishlistValue: () =>
        get()
          .items.filter((i) => !i.purchased)
          .reduce((sum, i) => sum + i.price, 0),
    }),
    {
      name: 'nabung-wishlist',
    }
  )
);
