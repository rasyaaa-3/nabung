import { useState } from 'react';
import { Check } from 'lucide-react';
import { useChatStore } from '../stores/useChatStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useWishlistStore } from '../stores/useWishlistStore';

export default function SettingsPage() {
  const { apiKey, setApiKey, clearMessages } = useChatStore();
  const [keyInput, setKeyInput] = useState(apiKey);
  const [saved, setSaved] = useState(false);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    setApiKey(keyInput.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleExport = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      transactions: useTransactionStore.getState().transactions,
      budgets: useBudgetStore.getState().budgets,
      wishlist: useWishlistStore.getState().items,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nabung-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleResetAll = () => {
    const confirmed = window.confirm(
      'Hapus semua transaksi, anggaran, wishlist, dan riwayat chat? Tindakan ini tidak bisa dibatalkan.'
    );
    if (!confirmed) return;

    useTransactionStore.setState({ transactions: [] });
    useBudgetStore.setState({ budgets: [] });
    useWishlistStore.setState({ items: [] });
    clearMessages();
  };

  return (
    <div className="page-container">
      <h1 className="page-title">Pengaturan</h1>

      {/* Chatbot AI */}
      <section className="mb-10">
        <h2 className="section-title">Chatbot AI</h2>
        <div className="rounded-md border border-border bg-surface p-5">
          <form onSubmit={handleSaveKey}>
            <label
              htmlFor="gemini-key"
              className="block text-sm font-medium text-text-primary mb-2"
            >
              Gemini API Key
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="gemini-key"
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Masukkan API key..."
                className="flex-1 rounded-md border border-border px-3 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
              >
                {saved ? (
                  <>
                    <Check size={15} />
                    Tersimpan
                  </>
                ) : (
                  'Simpan'
                )}
              </button>
            </div>
            <p className="mt-2 text-xs text-text-tertiary">
              Dapatkan API key gratis di{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-hover underline"
              >
                aistudio.google.com
              </a>
              . Key hanya disimpan di browser kamu.
            </p>
          </form>
        </div>
      </section>

      {/* Data */}
      <section className="mb-10">
        <h2 className="section-title">Data</h2>
        <div className="divide-y divide-border rounded-md border border-border bg-surface">
          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-text-primary">
                Ekspor Data
              </p>
              <p className="text-xs text-text-tertiary mt-0.5">
                Unduh semua catatan keuangan sebagai file JSON
              </p>
            </div>
            <button
              onClick={handleExport}
              className="shrink-0 rounded-md border border-border px-3.5 py-1.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-secondary"
            >
              Ekspor JSON
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 px-5 py-4">
            <div>
              <p className="text-sm font-medium text-text-primary">
                Hapus Semua Data
              </p>
              <p className="text-xs text-text-tertiary mt-0.5">
                Mengosongkan transaksi, anggaran, wishlist, dan chat
              </p>
            </div>
            <button
              onClick={handleResetAll}
              className="shrink-0 rounded-md border border-danger/30 px-3.5 py-1.5 text-sm font-medium text-danger transition-colors hover:bg-danger-light"
            >
              Hapus
            </button>
          </div>
        </div>
      </section>

      {/* Tentang */}
      <section>
        <h2 className="section-title">Tentang</h2>
        <div className="divide-y divide-border rounded-md border border-border bg-surface">
          <div className="flex items-center justify-between px-5 py-3.5 text-sm">
            <span className="text-text-secondary">Aplikasi</span>
            <span className="font-medium text-text-primary">Nabung</span>
          </div>
          <div className="flex items-center justify-between px-5 py-3.5 text-sm">
            <span className="text-text-secondary">Fungsi</span>
            <span className="text-text-primary">
              Pengatur keuangan & konsultasi AI
            </span>
          </div>
          <div className="flex items-center justify-between px-5 py-3.5 text-sm">
            <span className="text-text-secondary">Versi</span>
            <span className="text-text-primary">1.0.0</span>
          </div>
        </div>
      </section>
    </div>
  );
}
