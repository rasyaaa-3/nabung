import { useState } from 'react';
import { Check, Copy, RefreshCw, Smartphone } from 'lucide-react';
import { useChatStore } from '../stores/useChatStore';
import { useTransactionStore } from '../stores/useTransactionStore';
import { useBudgetStore } from '../stores/useBudgetStore';
import { useWishlistStore } from '../stores/useWishlistStore';
import { useSyncStore } from '../stores/useSyncStore';
import {
  formatRoomCode,
  generateRoomCode,
  isSyncConfigured,
  normalizeRoomCode,
  syncNow,
} from '../services/sync';
import { recordDeletions } from '../services/syncTombstones';

export default function SettingsPage() {
  const { apiKey, setApiKey, clearMessages } = useChatStore();
  const [keyInput, setKeyInput] = useState(apiKey);
  const [saved, setSaved] = useState(false);

  const syncEnabled = useSyncStore((state) => state.enabled);
  const roomCode = useSyncStore((state) => state.roomCode);
  const syncStatus = useSyncStore((state) => state.status);
  const lastSyncedAt = useSyncStore((state) => state.lastSyncedAt);
  const lastError = useSyncStore((state) => state.lastError);
  const enableSync = useSyncStore((state) => state.enableSync);
  const disableSync = useSyncStore((state) => state.disableSync);

  const [codeInput, setCodeInput] = useState('');
  const [joinError, setJoinError] = useState('');
  const [copied, setCopied] = useState(false);

  const isSyncing = syncStatus === 'syncing';
  const lastSyncedLabel = lastSyncedAt
    ? new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(lastSyncedAt))
    : null;

  const statusText =
    syncStatus === 'syncing'
      ? 'Menyinkronkan...'
      : syncStatus === 'error'
        ? 'Gagal sinkron'
        : lastSyncedLabel
          ? `Tersinkron terakhir ${lastSyncedLabel}`
          : 'Siap sinkron';

  const statusDotClass =
    syncStatus === 'syncing'
      ? 'bg-warning'
      : syncStatus === 'error'
        ? 'bg-danger'
        : 'bg-accent';

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    setApiKey(keyInput.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleCreateSyncCode = () => {
    enableSync(generateRoomCode());
    void syncNow();
  };

  const handleJoinSync = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeRoomCode(codeInput);

    if (code.length < 8) {
      setJoinError('Kode sinkron minimal 8 karakter.');
      return;
    }

    setJoinError('');
    setCodeInput('');
    enableSync(code);
    void syncNow();
  };

  const handleSyncNow = () => {
    void syncNow();
  };

  const handleCopyCode = async () => {
    const code = formatRoomCode(roomCode);

    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDisableSync = () => {
    const confirmed = window.confirm(
      'Putuskan sinkronisasi? Data yang sudah ada tetap tersimpan di perangkat ini.'
    );
    if (!confirmed) return;
    disableSync();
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

    recordDeletions(
      'transactions',
      useTransactionStore.getState().transactions.map((tx) => tx.id)
    );
    recordDeletions(
      'budgets',
      useBudgetStore.getState().budgets.map((budget) => budget.id)
    );
    recordDeletions(
      'wishlist',
      useWishlistStore.getState().items.map((item) => item.id)
    );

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

      {/* Sinkronisasi */}
      <section className="mb-10">
        <h2 className="section-title">Sinkronisasi Perangkat</h2>
        <div className="rounded-md border border-border bg-surface p-5">
          {!isSyncConfigured ? (
            <div>
              <p className="text-sm font-medium text-text-primary">
                Belum dikonfigurasi
              </p>
              <p className="mt-1 text-xs text-text-tertiary">
                Sinkronisasi butuh project Supabase gratis. Jalankan{' '}
                <code className="rounded bg-surface-secondary px-1 py-0.5">
                  supabase/schema.sql
                </code>{' '}
                lalu isi{' '}
                <code className="rounded bg-surface-secondary px-1 py-0.5">
                  VITE_SUPABASE_URL
                </code>{' '}
                dan{' '}
                <code className="rounded bg-surface-secondary px-1 py-0.5">
                  VITE_SUPABASE_ANON_KEY
                </code>{' '}
                (lihat README).
              </p>
            </div>
          ) : syncEnabled ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-md bg-accent-light p-2 text-accent-hover">
                    <Smartphone size={18} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-text-primary">
                      Tersambung ke cloud
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-tertiary">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${statusDotClass}`}
                      />
                      {statusText}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleSyncNow}
                  disabled={isSyncing}
                  className="flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    size={14}
                    className={isSyncing ? 'animate-spin' : undefined}
                  />
                  Sinkron sekarang
                </button>
              </div>

              <div className="rounded-md border border-border bg-surface-secondary px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-text-tertiary">Kode sinkron</p>
                    <p className="mt-1 truncate font-mono text-lg font-semibold tracking-[0.15em] text-text-primary">
                      {formatRoomCode(roomCode)}
                    </p>
                  </div>
                  <button
                    onClick={handleCopyCode}
                    className="flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-text-primary transition-colors hover:bg-surface-secondary"
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    {copied ? 'Tersalin' : 'Salin'}
                  </button>
                </div>
              </div>

              {lastError && (
                <p className="text-xs text-danger">{lastError}</p>
              )}

              <p className="text-xs text-text-tertiary">
                Di HP: buka aplikasi ini, masuk ke Pengaturan, tempel kode di
                atas pada bagian Sinkronisasi, lalu tekan Hubungkan. Data dari
                kedua perangkat akan digabung otomatis.
              </p>

              <button
                onClick={handleDisableSync}
                className="text-xs font-medium text-danger hover:underline"
              >
                Putuskan sinkronisasi
              </button>
            </div>
          ) : (
            <div>
              <p className="text-sm font-medium text-text-primary">
                Sinkronkan data antar perangkat
              </p>
              <p className="mt-1 text-xs text-text-tertiary">
                Transaksi, anggaran, dan wishlist akan tersimpan di cloud dan
                digabung otomatis antara laptop dan HP. Chat & API key tetap
                hanya di perangkat masing-masing.
              </p>

              <button
                onClick={handleCreateSyncCode}
                className="mt-4 flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
              >
                <Smartphone size={15} />
                Buat kode sinkron
              </button>

              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-[11px] uppercase tracking-wide text-text-tertiary">
                  atau
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <form
                onSubmit={handleJoinSync}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Masukkan kode dari perangkat lain"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 rounded-md border border-border px-3 py-2 font-mono text-sm uppercase tracking-wider text-text-primary placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-text-tertiary focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
                />
                <button
                  type="submit"
                  className="rounded-md border border-border px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:bg-surface-secondary"
                >
                  Hubungkan
                </button>
              </form>

              {joinError && (
                <p className="mt-2 text-xs text-danger">{joinError}</p>
              )}

              <p className="mt-3 text-xs text-text-tertiary">
                Simpan kode ini baik-baik. Siapa pun yang punya kode bisa
                melihat dan mengubah data keuangan kamu.
              </p>
            </div>
          )}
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
