import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import { useTransactionStore } from '../stores/useTransactionStore';
import { formatRupiah, getCurrentMonth, getMonthLabel, formatDateShort } from '../utils/format';
import { EXPENSE_CATEGORIES } from '../types';

const CHART_COLORS = [
  '#10b981',
  '#3b82f6',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
];

export default function DashboardPage() {
  const { transactions, getMonthlyIncome, getMonthlyExpense, getBalance } =
    useTransactionStore();

  const month = getCurrentMonth();
  const income = getMonthlyIncome(month);
  const expense = getMonthlyExpense(month);
  const balance = getBalance();

  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5),
    [transactions]
  );

  const categoryData = useMemo(() => {
    const currentMonth = getCurrentMonth();
    const totals: Record<string, number> = {};
    for (const tx of transactions) {
      if (tx.type === 'expense' && tx.date.startsWith(currentMonth)) {
        totals[tx.category] = (totals[tx.category] ?? 0) + tx.amount;
      }
    }
    return EXPENSE_CATEGORIES.map((cat) => ({
      name: cat.label,
      value: totals[cat.key] ?? 0,
    })).filter((d) => d.value > 0);
  }, [transactions]);

  const totalCategorySpend = categoryData.reduce((s, d) => s + d.value, 0);

  if (transactions.length === 0) {
    return (
      <div className="page-container">
        <h1 className="page-title">Dashboard</h1>
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <p className="text-text-secondary">Belum ada transaksi</p>
          <p className="mt-1 mb-5 text-sm text-text-tertiary">
            Mulai catat pemasukan dan pengeluaran kamu
          </p>
          <Link
            to="/transaksi"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            Catat Transaksi
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <h1 className="page-title">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-md border border-border bg-surface p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className={`stat-value ${balance >= 0 ? 'text-accent' : 'text-danger'}`}>
                {formatRupiah(balance)}
              </p>
              <p className="stat-label">Saldo</p>
            </div>
            <Wallet size={16} className="text-text-tertiary" />
          </div>
        </div>
        <div className="rounded-md border border-border bg-surface p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="stat-value text-accent">{formatRupiah(income)}</p>
              <p className="stat-label">Pemasukan {getMonthLabel(month).split(' ')[0]}</p>
            </div>
            <TrendingUp size={16} className="text-text-tertiary" />
          </div>
        </div>
        <div className="rounded-md border border-border bg-surface p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="stat-value text-danger">{formatRupiah(expense)}</p>
              <p className="stat-label">Pengeluaran {getMonthLabel(month).split(' ')[0]}</p>
            </div>
            <TrendingDown size={16} className="text-text-tertiary" />
          </div>
        </div>
      </div>

      {/* Charts + Recent */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pie Chart */}
        <div>
          <h2 className="section-title">Pengeluaran per Kategori</h2>
          {categoryData.length > 0 ? (
            <div className="rounded-md border border-border bg-surface p-5">
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {categoryData.map((_, i) => (
                        <Cell
                          key={i}
                          fill={CHART_COLORS[i % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatRupiah(Number(val ?? 0))}
                      contentStyle={{
                        fontSize: '0.8125rem',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        boxShadow: 'none',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-4 space-y-2">
                {categoryData.map((d, i) => (
                  <li key={d.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                      />
                      <span className="text-text-secondary">{d.name}</span>
                    </span>
                    <span className="text-text-tertiary">
                      {totalCategorySpend > 0
                        ? Math.round((d.value / totalCategorySpend) * 100)
                        : 0}
                      %
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-text-tertiary">Belum ada pengeluaran</p>
          )}
        </div>

        {/* Recent Transactions */}
        <div>
          <h2 className="section-title">Transaksi Terakhir</h2>
          <div className="rounded-md border border-border bg-surface">
            {recentTransactions.map((tx, i) => (
              <div
                key={tx.id}
                className={`flex items-center justify-between px-5 py-3.5 ${
                  i < recentTransactions.length - 1 ? 'border-b border-border' : ''
                }`}
              >
                <div>
                  <p className="text-sm text-text-primary">
                    {tx.note || '(tanpa catatan)'}
                  </p>
                  <p className="text-xs text-text-tertiary">
                    {formatDateShort(tx.date)}
                  </p>
                </div>
                <p
                  className={`text-sm font-medium ${
                    tx.type === 'income' ? 'text-accent' : 'text-danger'
                  }`}
                >
                  {tx.type === 'income' ? '+' : '-'}
                  {formatRupiah(tx.amount)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
