import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Budget } from '../types';
import { generateId, getCurrentMonth } from '../utils/format';
import { recordDeletion } from '../services/syncTombstones';

interface BudgetState {
  budgets: Budget[];
  setBudget: (category: string, limit: number, month?: string) => void;
  getBudget: (category: string, month?: string) => Budget | undefined;
  getMonthlyBudgets: (month?: string) => Budget[];
  deleteBudget: (id: string) => void;
}

export const useBudgetStore = create<BudgetState>()(
  persist(
    (set, get) => ({
      budgets: [],

      setBudget: (category, limit, month) => {
        const targetMonth = month || getCurrentMonth();
        const existing = get().budgets.find(
          (b) => b.category === category && b.month === targetMonth
        );

        if (existing) {
          set((state) => ({
            budgets: state.budgets.map((b) =>
              b.id === existing.id ? { ...b, limit, updatedAt: Date.now() } : b
            ),
          }));
        } else {
          const newBudget: Budget = {
            id: generateId(),
            category: category as Budget['category'],
            limit,
            month: targetMonth,
            updatedAt: Date.now(),
          };
          set((state) => ({
            budgets: [...state.budgets, newBudget],
          }));
        }
      },

      getBudget: (category, month) => {
        const target = month || getCurrentMonth();
        return get().budgets.find(
          (b) => b.category === category && b.month === target
        );
      },

      getMonthlyBudgets: (month) => {
        const target = month || getCurrentMonth();
        return get().budgets.filter((b) => b.month === target);
      },

      deleteBudget: (id) => {
        recordDeletion('budgets', id);
        set((state) => ({
          budgets: state.budgets.filter((b) => b.id !== id),
        }));
      },
    }),
    {
      name: 'nabung-budgets',
    }
  )
);
