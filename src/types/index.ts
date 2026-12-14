// === Transaction Types ===

export type TransactionType = 'income' | 'expense';

export type ExpenseCategory =
  | 'food'
  | 'transport'
  | 'academic'
  | 'hobby'
  | 'entertainment'
  | 'bills'
  | 'other';

export type IncomeCategory =
  | 'allowance'
  | 'salary'
  | 'freelance'
  | 'gift'
  | 'other';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: ExpenseCategory | IncomeCategory;
  note: string;
  date: string; // ISO date string YYYY-MM-DD
  createdAt: number; // timestamp
  updatedAt?: number; // timestamp, dipakai untuk sinkronisasi
}

// === Budget Types ===

export interface Budget {
  id: string;
  category: ExpenseCategory;
  limit: number;
  month: string; // YYYY-MM
  updatedAt?: number; // timestamp, dipakai untuk sinkronisasi
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string; // ISO date
  createdAt: number;
}

// === Wishlist Types ===

export type WishlistPriority = 'high' | 'medium' | 'low';

export interface WishlistItem {
  id: string;
  name: string;
  price: number;
  category: string;
  priority: WishlistPriority;
  link?: string;
  note?: string;
  purchased: boolean;
  createdAt: number;
  updatedAt?: number; // timestamp, dipakai untuk sinkronisasi
}

// === Chat Types ===

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  actions?: string[];
  timestamp: number;
}

// === Category Metadata ===

export interface CategoryMeta {
  key: string;
  label: string;
  icon: string; // lucide icon name
}

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { key: 'food', label: 'Makan & Minum', icon: 'UtensilsCrossed' },
  { key: 'transport', label: 'Transportasi', icon: 'Bus' },
  { key: 'academic', label: 'Akademik', icon: 'BookOpen' },
  { key: 'hobby', label: 'Hobi', icon: 'Palette' },
  { key: 'entertainment', label: 'Hiburan', icon: 'Tv' },
  { key: 'bills', label: 'Tagihan', icon: 'Receipt' },
  { key: 'other', label: 'Lainnya', icon: 'MoreHorizontal' },
];

export const INCOME_CATEGORIES: CategoryMeta[] = [
  { key: 'allowance', label: 'Uang Bulanan', icon: 'Wallet' },
  { key: 'salary', label: 'Gaji', icon: 'Banknote' },
  { key: 'freelance', label: 'Freelance', icon: 'Laptop' },
  { key: 'gift', label: 'Hadiah', icon: 'Gift' },
  { key: 'other', label: 'Lainnya', icon: 'MoreHorizontal' },
];
