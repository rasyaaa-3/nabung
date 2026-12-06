import { useBudgetStore } from '../stores/useBudgetStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { useWishlistStore } from '../stores/useWishlistStore';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type ExpenseCategory,
  type IncomeCategory,
  type TransactionType,
  type WishlistPriority,
} from '../types';
import { formatRupiah, getCurrentMonth } from '../utils/format';

export const CHATBOT_FUNCTION_DECLARATIONS = [
  {
    name: 'add_transaction',
    description:
      'Catat transaksi pemasukan atau pengeluaran baru ke menu Transaksi berdasarkan cerita atau perintah user.',
    parameters: {
      type: 'OBJECT',
      properties: {
        type: {
          type: 'STRING',
          enum: ['income', 'expense'],
          description: 'income untuk pemasukan, expense untuk pengeluaran.',
        },
        amount: {
          type: 'NUMBER',
          description: 'Nominal uang dalam Rupiah (angka positif tanpa titik/koma).',
        },
        category: {
          type: 'STRING',
          enum: [
            'food',
            'transport',
            'academic',
            'hobby',
            'entertainment',
            'bills',
            'allowance',
            'salary',
            'freelance',
            'gift',
            'other',
          ],
          description:
            'Kategori transaksi. Untuk expense: food, transport, academic, hobby, entertainment, bills, other. Untuk income: allowance, salary, freelance, gift, other.',
        },
        note: {
          type: 'STRING',
          description: 'Catatan singkat transaksi, misal "Beli RG Wing Gundam" atau "Uang bulanan".',
        },
        date: {
          type: 'STRING',
          description: 'Tanggal format YYYY-MM-DD. Jika tidak disebut, gunakan tanggal hari ini.',
        },
      },
      required: ['type', 'amount', 'category', 'note'],
    },
  },
  {
    name: 'delete_transaction',
    description: 'Hapus transaksi dari daftar Transaksi berdasarkan ID transaksi.',
    parameters: {
      type: 'OBJECT',
      properties: {
        id: {
          type: 'STRING',
          description: 'ID transaksi yang ingin dihapus (ambil dari data transaksi terbaru).',
        },
      },
      required: ['id'],
    },
  },
  {
    name: 'set_budget',
    description:
      'Atur atau ubah batas anggaran bulanan untuk kategori pengeluaran di menu Anggaran.',
    parameters: {
      type: 'OBJECT',
      properties: {
        category: {
          type: 'STRING',
          enum: ['food', 'transport', 'academic', 'hobby', 'entertainment', 'bills', 'other'],
          description: 'Kategori pengeluaran yang anggarannya mau diatur.',
        },
        limit: {
          type: 'NUMBER',
          description: 'Batas maksimal pengeluaran per bulan dalam Rupiah. Isi 0 untuk menghapus anggaran.',
        },
        month: {
          type: 'STRING',
          description: 'Bulan format YYYY-MM. Jika tidak disebut, gunakan bulan berjalan.',
        },
      },
      required: ['category', 'limit'],
    },
  },
  {
    name: 'add_wishlist_item',
    description: 'Tambahkan barang baru ke menu Wishlist.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: {
          type: 'STRING',
          description: 'Nama barang yang diinginkan.',
        },
        price: {
          type: 'NUMBER',
          description: 'Perkiraan harga barang dalam Rupiah.',
        },
        category: {
          type: 'STRING',
          enum: ['Hobi', 'Elektronik', 'Fashion', 'Buku', 'Lainnya'],
          description: 'Kategori barang wishlist.',
        },
        priority: {
          type: 'STRING',
          enum: ['high', 'medium', 'low'],
          description: 'Prioritas barang: high (tinggi), medium (sedang), low (rendah).',
        },
        note: {
          type: 'STRING',
          description: 'Catatan tambahan opsional.',
        },
      },
      required: ['name', 'price', 'category'],
    },
  },
  {
    name: 'mark_wishlist_purchased',
    description:
      'Tandai item di Wishlist sebagai sudah dibeli, dan otomatis catat sebagai pengeluaran jika recordExpense=true.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'ID atau nama barang di wishlist yang sudah dibeli.',
        },
        recordExpense: {
          type: 'BOOLEAN',
          description: 'Default true: otomatis catat pembelian ini sebagai pengeluaran.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'delete_wishlist_item',
    description: 'Hapus barang dari daftar Wishlist berdasarkan ID atau nama barang.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'ID atau nama barang di wishlist yang ingin dihapus.',
        },
      },
      required: ['query'],
    },
  },
];

export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getCategoryLabel(key: string): string {
  const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  return all.find((c) => c.key === key)?.label || key;
}

function normalizeExpenseCategory(raw: unknown): ExpenseCategory {
  const valid = EXPENSE_CATEGORIES.map((c) => c.key);
  return typeof raw === 'string' && valid.includes(raw)
    ? (raw as ExpenseCategory)
    : 'other';
}

function normalizeIncomeCategory(raw: unknown): IncomeCategory {
  const valid = INCOME_CATEGORIES.map((c) => c.key);
  return typeof raw === 'string' && valid.includes(raw)
    ? (raw as IncomeCategory)
    : 'other';
}

function isValidIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidMonth(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value);
}

export interface ToolExecutionResult {
  result: Record<string, unknown>;
  summary?: string;
}

export function executeChatbotTool(
  name: string,
  args: Record<string, unknown> = {}
): ToolExecutionResult {
  const txStore = useTransactionStore.getState();
  const budgetStore = useBudgetStore.getState();
  const wishlistStore = useWishlistStore.getState();

  switch (name) {
    case 'add_transaction': {
      const type: TransactionType = args.type === 'income' ? 'income' : 'expense';
      const amount = Number(args.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return {
          result: { success: false, error: 'Nominal transaksi harus lebih dari 0.' },
        };
      }
      const category =
        type === 'income'
          ? normalizeIncomeCategory(args.category)
          : normalizeExpenseCategory(args.category);
      const note = typeof args.note === 'string' ? args.note.trim() : '';
      const date = isValidIsoDate(args.date) ? args.date : getTodayLocalDate();

      txStore.addTransaction({ type, amount, category, note, date });

      const sign = type === 'income' ? '+' : '-';
      const label = note || getCategoryLabel(category);
      return {
        result: {
          success: true,
          type,
          amount,
          category,
          note,
          date,
          newBalance: useTransactionStore.getState().getBalance(),
        },
        summary: `Transaksi dicatat: ${label} (${sign}${formatRupiah(amount)})`,
      };
    }

    case 'delete_transaction': {
      const id = typeof args.id === 'string' ? args.id.trim() : '';
      const target = txStore.transactions.find((t) => t.id === id);
      if (!target) {
        return {
          result: { success: false, error: 'Transaksi dengan ID tersebut tidak ditemukan.' },
        };
      }
      txStore.deleteTransaction(target.id);
      return {
        result: { success: true, deletedId: target.id },
        summary: `Transaksi dihapus: ${target.note || getCategoryLabel(target.category)}`,
      };
    }

    case 'set_budget': {
      const category = normalizeExpenseCategory(args.category);
      const limit = Number(args.limit);
      const month = isValidMonth(args.month) ? args.month : getCurrentMonth();

      if (!Number.isFinite(limit) || limit < 0) {
        return {
          result: { success: false, error: 'Batas anggaran tidak valid.' },
        };
      }

      if (limit === 0) {
        const existing = budgetStore.getBudget(category, month);
        if (existing) {
          budgetStore.deleteBudget(existing.id);
          return {
            result: { success: true, removed: true, category, month },
            summary: `Anggaran ${getCategoryLabel(category)} dihapus`,
          };
        }
        return {
          result: { success: false, error: 'Anggaran untuk kategori tersebut belum ada.' },
        };
      }

      budgetStore.setBudget(category, limit, month);
      return {
        result: { success: true, category, limit, month },
        summary: `Anggaran ${getCategoryLabel(category)} diatur: ${formatRupiah(limit)}`,
      };
    }

    case 'add_wishlist_item': {
      const itemName = typeof args.name === 'string' ? args.name.trim() : '';
      const price = Number(args.price);
      if (!itemName || !Number.isFinite(price) || price <= 0) {
        return {
          result: { success: false, error: 'Nama barang dan harga valid wajib diisi.' },
        };
      }
      const category =
        typeof args.category === 'string' && args.category.trim()
          ? args.category.trim()
          : 'Lainnya';
      const priority: WishlistPriority =
        args.priority === 'high' || args.priority === 'low' ? args.priority : 'medium';
      const note = typeof args.note === 'string' && args.note.trim() ? args.note.trim() : undefined;

      wishlistStore.addItem({
        name: itemName,
        price,
        category,
        priority,
        note,
      });

      return {
        result: { success: true, name: itemName, price, category, priority },
        summary: `Wishlist ditambah: ${itemName} (${formatRupiah(price)})`,
      };
    }

    case 'mark_wishlist_purchased': {
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const active = wishlistStore.getActiveItems();
      const target =
        active.find((i) => i.id.toLowerCase() === query) ||
        active.find((i) => i.name.toLowerCase().includes(query));

      if (!target) {
        return {
          result: { success: false, error: 'Item wishlist aktif tidak ditemukan.' },
        };
      }

      const recordExpense = args.recordExpense !== false;
      if (recordExpense) {
        txStore.addTransaction({
          type: 'expense',
          amount: target.price,
          category: target.category.toLowerCase() === 'hobi' ? 'hobby' : 'other',
          note: target.name,
          date: getTodayLocalDate(),
        });
      }
      wishlistStore.markPurchased(target.id);

      return {
        result: {
          success: true,
          item: target.name,
          price: target.price,
          recordedExpense: recordExpense,
        },
        summary: recordExpense
          ? `Wishlist dibeli & dicatat: ${target.name} (-${formatRupiah(target.price)})`
          : `Wishlist ditandai dibeli: ${target.name}`,
      };
    }

    case 'delete_wishlist_item': {
      const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
      const all = wishlistStore.items;
      const target =
        all.find((i) => i.id.toLowerCase() === query) ||
        all.find((i) => i.name.toLowerCase().includes(query));

      if (!target) {
        return {
          result: { success: false, error: 'Item wishlist tidak ditemukan.' },
        };
      }

      wishlistStore.deleteItem(target.id);
      return {
        result: { success: true, deletedItem: target.name },
        summary: `Wishlist dihapus: ${target.name}`,
      };
    }

    default:
      return {
        result: { success: false, error: `Fungsi ${name} tidak dikenali.` },
      };
  }
}
