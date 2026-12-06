import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { EXPENSE_CATEGORIES } from '../types';
import { formatRupiah, getCurrentMonth, getMonthLabel } from '../utils/format';

export default function BudgetPage() {
  const { setBudget, deleteBudget, getMonthlyBudgets } = useBudgetStore();
  const { getCategoryTotal } = useTransactionStore();
  const [showModal, setShowModal] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [limitAmount, setLimitAmount] = useState('');

  const month = getCurrentMonth();
  const monthlyBudgets = getMonthlyBudgets(month);

  const totalBudget = monthlyBudgets.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = monthlyBudgets.reduce(
    (sum, b) => sum + getCategoryTotal(b.category, month),
    0
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory || !limitAmount) return;
    setBudget(selectedCategory, Number(limitAmount), month);
    setSelectedCategory('');
    setLimitAmount('');
    setShowModal(false);
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    const existing = monthlyBudgets.find((b) => b.category === cat);
    setLimitAmount(existing ? String(existing.limit) : '');
  };

  return (
    <div className="page-container">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="page-title mb-0">Anggaran</h1>
          <p className="text-sm text-text-secondary mt-1">
            {getMonthLabel(month)}
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
        >
          <Plus size={16} />
          Atur
        </button>
      </div>

      {/* Summary */}
      {monthlyBudgets.length > 0 && (
        <div className="mb-8 flex gap-8">
          <div>
            <p className="text-sm text-text-secondary">Total anggaran</p>
            <p className="text-lg font-semibold text-text-primary">
              {formatRupiah(totalBudget)}
            </p>
          </div>
          <div>
            <p className="text-sm text-text-secondary">Sudah terpakai</p>
            <p
              className={`text-lg font-semibold ${
                totalSpent > totalBudget ? 'text-danger' : 'text-text-primary'
              }`}
            >
              {formatRupiah(totalSpent)}
            </p>
          </div>
        </div>
      )}

      {/* Budget list */}
      {monthlyBudgets.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-text-secondary">Belum ada anggaran</p>
          <p className="mt-1 text-sm text-text-tertiary">
            Mulai atur batas pengeluaran per kategori
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {monthlyBudgets.map((budget) => {
            const spent = getCategoryTotal(budget.category, month);
            const percentage = budget.limit > 0 ? (spent / budget.limit) * 100 : 0;
            const catMeta = EXPENSE_CATEGORIES.find(
              (c) => c.key === budget.category
            );
            const isOver = percentage >= 100;
            const isWarning = percentage >= 75 && percentage < 100;

            return (
              <div key={budget.id} className="group">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm font-medium text-text-primary">
                    {catMeta?.label || budget.category}
                  </p>
                  <div className="flex items-center gap-3">
                    <p
                      className={`text-sm ${
                        isOver
                          ? 'text-danger font-medium'
                          : 'text-text-secondary'
                      }`}
                    >
                      {formatRupiah(spent)}{' '}
                      <span className="text-text-tertiary">
                        / {formatRupiah(budget.limit)}
                      </span>
                    </p>
                    <button
                      onClick={() => deleteBudget(budget.id)}
                      className="opacity-0 group-hover:opacity-100 text-text-tertiary hover:text-danger transition-all text-xs"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-surface-secondary overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isOver
                        ? 'bg-danger'
                        : isWarning
                          ? 'bg-warning'
                          : 'bg-accent'
                    }`}
                    style={{ width: `${Math.min(percentage, 100)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-md border border-border bg-surface p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold text-text-primary">
                Atur Anggaran
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-text-tertiary hover:text-text-secondary"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Kategori
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                >
                  <option value="">Pilih kategori</option>
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Batas anggaran
                </label>
                <input
                  type="number"
                  value={limitAmount}
                  onChange={(e) => setLimitAmount(e.target.value)}
                  placeholder="0"
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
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
