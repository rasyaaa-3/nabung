import { useState, useMemo } from 'react';
import { Plus, X, Search, Trash2 } from 'lucide-react';
import { useTransactionStore } from '../stores/useTransactionStore';
import type { TransactionType, ExpenseCategory, IncomeCategory } from '../types';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../types';
import { formatRupiah, formatDate } from '../utils/format';

type FilterType = 'all' | 'income' | 'expense';

export default function TransactionPage() {
  const { transactions, addTransaction, deleteTransaction } = useTransactionStore();
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');

  // Form state
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  const filteredTransactions = useMemo(() => {
    let list = [...transactions].sort((a, b) => b.createdAt - a.createdAt);
    if (filter !== 'all') {
      list = list.filter((tx) => tx.type === filter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (tx) =>
          tx.note.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q)
      );
    }
    return list;
  }, [transactions, filter, search]);

  const categories = txType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const resetForm = () => {
    setTxType('expense');
    setAmount('');
    setCategory('');
    setNote('');
    setDate(new Date().toISOString().split('T')[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!numAmount || !category || !date) return;

    addTransaction({
      type: txType,
      amount: numAmount,
      category: category as ExpenseCategory | IncomeCategory,
      note,
      date,
    });

    resetForm();
    setShowModal(false);
  };

  const getCategoryLabel = (key: string): string => {
    const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
    return all.find((c) => c.key === key)?.label || key;
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Transaksi</h1>

      {/* Top bar */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary"
          />
          <input
            type="text"
            placeholder="Cari transaksi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-border bg-surface py-2 pl-9 pr-3 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
        >
          <Plus size={16} />
          Tambah
        </button>
      </div>

      {/* Filter tabs */}
      <div className="mb-6 flex gap-6 border-b border-border">
        {([
          ['all', 'Semua'],
          ['income', 'Pemasukan'],
          ['expense', 'Pengeluaran'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`pb-2.5 text-sm transition-colors ${
              filter === key
                ? 'border-b-2 border-accent font-medium text-text-primary'
                : 'text-text-tertiary hover:text-text-secondary'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Transaction list */}
      {filteredTransactions.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-text-secondary">Belum ada transaksi</p>
        </div>
      ) : (
        <div className="rounded-md border border-border bg-surface">
          {filteredTransactions.map((tx, i) => (
            <div
              key={tx.id}
              className={`group flex items-center justify-between px-5 py-3.5 transition-colors hover:bg-surface-secondary ${
                i < filteredTransactions.length - 1
                  ? 'border-b border-border'
                  : ''
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm text-text-primary truncate">
                    {tx.note || getCategoryLabel(tx.category)}
                  </p>
                  <span className="shrink-0 text-xs text-text-tertiary">
                    {getCategoryLabel(tx.category)}
                  </span>
                </div>
                <p className="text-xs text-text-tertiary mt-0.5">
                  {formatDate(tx.date)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <p
                  className={`text-sm font-medium whitespace-nowrap ${
                    tx.type === 'income' ? 'text-accent' : 'text-danger'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}
                  {formatRupiah(tx.amount)}
                </p>
                <button
                  onClick={() => deleteTransaction(tx.id)}
                  className="opacity-0 group-hover:opacity-100 text-text-tertiary hover:text-danger transition-all"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Transaction Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md rounded-md border border-border bg-surface p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-text-primary">
                Tambah Transaksi
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-text-tertiary hover:text-text-secondary"
              >
                <X size={18} />
              </button>
            </div>

            {/* Type Toggle */}
            <div className="flex mb-5 rounded-md border border-border">
              <button
                onClick={() => {
                  setTxType('income');
                  setCategory('');
                }}
                className={`flex-1 py-2 text-sm font-medium transition-colors rounded-l-md ${
                  txType === 'income'
                    ? 'bg-accent text-white'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Pemasukan
              </button>
              <button
                onClick={() => {
                  setTxType('expense');
                  setCategory('');
                }}
                className={`flex-1 py-2 text-sm font-medium transition-colors rounded-r-md ${
                  txType === 'expense'
                    ? 'bg-accent text-white'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Pengeluaran
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Jumlah
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-lg font-semibold text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Kategori
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  <option value="">Pilih kategori</option>
                  {categories.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Catatan
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Opsional"
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              <button
                type="submit"
                className="w-full rounded-md bg-accent py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
              >
                Simpan
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
