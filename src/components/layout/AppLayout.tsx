import { NavLink, Outlet } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowUpDown,
  Target,
  Heart,
  MessageCircle,
  Settings,
} from 'lucide-react';
import { useSyncStore } from '../../stores/useSyncStore';

const NAV_ITEMS = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/transaksi', icon: ArrowUpDown, label: 'Transaksi' },
  { to: '/anggaran', icon: Target, label: 'Anggaran' },
  { to: '/wishlist', icon: Heart, label: 'Wishlist' },
  { to: '/chat', icon: MessageCircle, label: 'Chatbot' },
  { to: '/pengaturan', icon: Settings, label: 'Pengaturan' },
];

export default function AppLayout() {
  const syncEnabled = useSyncStore((state) => state.enabled);

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="hidden md:flex w-56 flex-col border-r border-border bg-surface">
        <div className="px-5 py-6">
          <h1 className="text-lg font-semibold tracking-tight text-text-primary">
            Nabung
          </h1>
        </div>

        <nav className="flex-1 px-3">
          <ul className="space-y-0.5">
            {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                      isActive
                        ? 'bg-accent-light text-accent-hover font-medium'
                        : 'text-text-secondary hover:text-text-primary hover:bg-surface-secondary'
                    }`
                  }
                >
                  <Icon size={18} strokeWidth={1.8} />
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-border px-5 py-4">
          <p className="text-xs text-text-tertiary">
            {syncEnabled
              ? 'Data tersinkron antar perangkat'
              : 'Data tersimpan di browser'}
          </p>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="fixed top-0 left-0 right-0 z-40 flex h-14 items-center justify-between border-b border-border bg-surface px-4 md:hidden">
        <span className="text-base font-semibold tracking-tight text-text-primary">
          Nabung
        </span>
        <NavLink
          to="/pengaturan"
          aria-label="Pengaturan"
          className={({ isActive }) =>
            `rounded-md p-2 transition-colors ${
              isActive
                ? 'bg-accent-light text-accent-hover'
                : 'text-text-secondary hover:bg-surface-secondary hover:text-text-primary'
            }`
          }
        >
          <Settings size={18} strokeWidth={1.8} />
        </NavLink>
      </header>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-border bg-surface md:hidden">
        {NAV_ITEMS.slice(0, 5).map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] transition-colors ${
                isActive
                  ? 'text-accent-hover font-medium'
                  : 'text-text-tertiary'
              }`
            }
          >
            <Icon size={20} strokeWidth={1.8} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto pt-14 pb-20 md:pt-0 md:pb-0">
        <Outlet />
      </main>
    </div>
  );
}
