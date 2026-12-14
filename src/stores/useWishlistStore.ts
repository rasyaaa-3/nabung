import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WishlistItem } from '../types';
import { generateId } from '../utils/format';
import { recordDeletion } from '../services/syncTombstones';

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
        const now = Date.now();
        const newItem: WishlistItem = {
          ...item,
          id: generateId(),
          purchased: false,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          items: [newItem, ...state.items],
        }));
      },

      updateItem: (id, updates) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, ...updates, updatedAt: Date.now() }
              : item
          ),
        }));
      },

      deleteItem: (id) => {
        recordDeletion('wishlist', id);
        set((state) => ({
          items: state.items.filter((item) => item.id !== id),
        }));
      },

      markPurchased: (id) => {
        set((state) => ({
          items: state.items.map((item) =>
            item.id === id
              ? { ...item, purchased: true, updatedAt: Date.now() }
              : item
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
