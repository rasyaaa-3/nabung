import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Transaction } from '../types';
import { generateId, getCurrentMonth } from '../utils/format';
import { recordDeletion } from '../services/syncTombstones';

interface TransactionState {
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  updateTransaction: (id: string, tx: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  getMonthlyTransactions: (month?: string) => Transaction[];
  getMonthlyIncome: (month?: string) => number;
  getMonthlyExpense: (month?: string) => number;
  getBalance: () => number;
  getCategoryTotal: (category: string, month?: string) => number;
}

export const useTransactionStore = create<TransactionState>()(
  persist(
    (set, get) => ({
      transactions: [],

      addTransaction: (tx) => {
        const now = Date.now();
        const newTx: Transaction = {
          ...tx,
          id: generateId(),
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          transactions: [newTx, ...state.transactions],
        }));
      },

      updateTransaction: (id, updates) => {
        set((state) => ({
          transactions: state.transactions.map((tx) =>
            tx.id === id ? { ...tx, ...updates, updatedAt: Date.now() } : tx
          ),
        }));
      },

      deleteTransaction: (id) => {
        recordDeletion('transactions', id);
        set((state) => ({
          transactions: state.transactions.filter((tx) => tx.id !== id),
        }));
      },

      getMonthlyTransactions: (month) => {
        const target = month || getCurrentMonth();
        return get().transactions.filter((tx) => tx.date.startsWith(target));
      },

      getMonthlyIncome: (month) => {
        const target = month || getCurrentMonth();
        return get()
          .transactions.filter(
            (tx) => tx.type === 'income' && tx.date.startsWith(target)
          )
          .reduce((sum, tx) => sum + tx.amount, 0);
      },

      getMonthlyExpense: (month) => {
        const target = month || getCurrentMonth();
        return get()
          .transactions.filter(
            (tx) => tx.type === 'expense' && tx.date.startsWith(target)
          )
          .reduce((sum, tx) => sum + tx.amount, 0);
      },

      getBalance: () => {
        return get().transactions.reduce((bal, tx) => {
          return tx.type === 'income' ? bal + tx.amount : bal - tx.amount;
        }, 0);
      },

      getCategoryTotal: (category, month) => {
        const target = month || getCurrentMonth();
        return get()
          .transactions.filter(
            (tx) =>
              tx.type === 'expense' &&
              tx.category === category &&
              tx.date.startsWith(target)
          )
          .reduce((sum, tx) => sum + tx.amount, 0);
      },
    }),
    {
      name: 'nabung-transactions',
    }
  )
);
