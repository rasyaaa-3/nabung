import { useState } from 'react';
import { Plus, X, Check, Trash2, ExternalLink } from 'lucide-react';
import { useWishlistStore } from '../stores/useWishlistStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import type { WishlistPriority } from '../types';
import { formatRupiah } from '../utils/format';

const WISHLIST_CATEGORIES = ['Hobi', 'Elektronik', 'Fashion', 'Buku', 'Lainnya'];
const PRIORITY_OPTIONS: { value: WishlistPriority; label: string }[] = [
  { value: 'high', label: 'Tinggi' },
  { value: 'medium', label: 'Sedang' },
  { value: 'low', label: 'Rendah' },
];

const PRIORITY_COLORS: Record<WishlistPriority, string> = {
  high: 'bg-accent',
  medium: 'bg-warning',
  low: 'bg-text-tertiary',
};

type Tab = 'active' | 'purchased';

export default function WishlistPage() {
  const { items, addItem, deleteItem, markPurchased, getActiveItems, getPurchasedItems, getTotalWishlistValue } =
    useWishlistStore();
  const { addTransaction } = useTransactionStore();
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState<Tab>('active');

  // Form
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState<WishlistPriority>('medium');
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');

  const activeItems = getActiveItems();
  const purchasedItems = getPurchasedItems();
  const displayedItems = tab === 'active' ? activeItems : purchasedItems;
  const totalValue = getTotalWishlistValue();

  const resetForm = () => {
    setName('');
    setPrice('');
    setCategory('');
    setPriority('medium');
    setLink('');
    setNote('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !price || !category) return;

    addItem({
      name,
      price: Number(price),
      category,
      priority,
      link: link || undefined,
      note: note || undefined,
    });

    resetForm();
    setShowModal(false);
  };

  const handlePurchase = (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;

    addTransaction({
      type: 'expense',
      amount: item.price,
      category: 'hobby',
      note: item.name,
      date: new Date().toISOString().split('T')[0],
    });

    markPurchased(id);
  };

  return (
    <div className="page-container">
      <div className="flex items-start justify-between mb-2">
        <h1 className="page-title mb-0">Wishlist</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
        >
          <Plus size={16} />
          Tambah
        </button>
      </div>

      {activeItems.length > 0 && (
        <p className="text-sm text-text-secondary mb-5">
          {activeItems.length} item — Total {formatRupiah(totalValue)}
        </p>
      )}

      {/* Tabs */}
      <div className="mb-6 flex gap-6 border-b border-border">
        {([
          ['active', 'Aktif'],
          ['purchased', 'Sudah Dibeli'],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`pb-2.5 text-sm transition-colors ${
              tab === key
                ? 'border-b-2 border-accent font-medium text-text-primary'
                : 'text-text-tertiary hover:text-text-secondary'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      {displayedItems.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-text-secondary">
            {tab === 'active' ? 'Belum ada wishlist' : 'Belum ada yang dibeli'}
          </p>
        </div>
      ) : (
        <div className="rounded-md border border-border bg-surface">
          {displayedItems.map((item, i) => (
            <div
              key={item.id}
              className={`group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-surface-secondary ${
                i < displayedItems.length - 1 ? 'border-b border-border' : ''
              }`}
            >
              {/* Priority dot */}
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_COLORS[item.priority]}`}
              />

              {/* Info */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p
                    className={`text-sm truncate ${
                      item.purchased
                        ? 'text-text-tertiary line-through'
                        : 'text-text-primary'
                    }`}
                  >
                    {item.name}
                  </p>
                  {item.link && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-text-tertiary hover:text-accent"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}
                </div>
                <p className="text-xs text-text-tertiary">{item.category}</p>
              </div>

              {/* Price */}
              <p className="text-sm font-medium text-text-primary whitespace-nowrap">
                {formatRupiah(item.price)}
              </p>

              {/* Actions */}
              {!item.purchased && (
                <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-all">
                  <button
                    onClick={() => handlePurchase(item.id)}
                    title="Tandai sudah dibeli"
                    className="text-text-tertiary hover:text-accent"
                  >
                    <Check size={15} />
                  </button>
                  <button
                    onClick={() => deleteItem(item.id)}
                    title="Hapus"
                    className="text-text-tertiary hover:text-danger"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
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
                Tambah Wishlist
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-text-tertiary hover:text-text-secondary"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Nama barang
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Harga
                </label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0"
                  required
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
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
                    <option value="">Pilih</option>
                    {WISHLIST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm text-text-secondary">
                    Prioritas
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as WishlistPriority)}
                    className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                  >
                    {PRIORITY_OPTIONS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm text-text-secondary">
                  Link
                </label>
                <input
                  type="url"
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="https:// (opsional)"
                  className="w-full rounded-md border border-border px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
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
