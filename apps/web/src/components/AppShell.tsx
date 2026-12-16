import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Lenis from 'lenis';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  MousePointerClick,
  Printer,
  Sun,
  UserCog,
  Wallet,
} from 'lucide-react';
import { apiFetch } from '../lib/apiClient';
import { useUiStore, type ColorSchemePref } from '../stores/useUiStore';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';
import { FloatingReviewDrawer } from './FloatingReviewDrawer';
import { RouteAutoRestoreGuard } from './RouteAutoRestoreGuard';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, ownerOnly: true },
  { to: '/orders', label: 'Antrean Pesanan', icon: ClipboardList, ownerOnly: true },
  { to: '/thermal-studio', label: 'Stiker 70x50', icon: Printer, ownerOnly: true },
  { to: '/kitchen', label: 'Dapur', icon: ChefHat },
  { to: '/finance', label: 'Keuangan & OCR', icon: Wallet, ownerOnly: true },
  { to: '/analytics', label: 'Analitik DS', icon: BarChart3, ownerOnly: true },
  { to: '/staff', label: 'Manajemen Staf', icon: UserCog, ownerOnly: true },
];

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    activeRole,
    setActiveRole,
    authUser,
    refreshToken,
    clearAuthSession,
    showToast,
    colorScheme,
    setColorScheme,
    setReviewDrawerOpen,
    openGuide,
    startSpotlightTour,
    toastMessage,
  } = useUiStore();
  const isPulled = useWaPullSandboxStore((s) => s.isPulled);
  const pulledCount = useWaPullSandboxStore((s) => s.pulledOrders.length);
  const activeTransitionRef = useRef<{ skipTransition?: () => void; finished?: Promise<void> } | null>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({
      duration: 0.9,
      smoothWheel: true,
      prevent: (node) =>
        Boolean(
          node.closest(
            'dialog[open], .overflow-y-auto, .table-wrapper, [data-lenis-prevent]',
          ),
        ),
    });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  const navigateSmooth = (to: string) => {
    if (location.pathname === to) return;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { skipTransition?: () => void; finished?: Promise<void> };
    };
    if (!doc.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigate(to);
      return;
    }
    activeTransitionRef.current?.skipTransition?.();
    const tr = doc.startViewTransition(() => {
      navigate(to);
    });
    activeTransitionRef.current = tr;
    tr.finished?.finally(() => {
      if (activeTransitionRef.current === tr) {
        activeTransitionRef.current = null;
      }
    });
  };

  const handleRoleSwitch = (nextRole: 'OWNER' | 'KITCHEN') => {
    setActiveRole(nextRole);
    if (nextRole === 'KITCHEN') {
      navigateSmooth('/kitchen');
    } else if (location.pathname === '/kitchen') {
      navigateSmooth('/');
    }
  };

  const handleLogout = async () => {
    if (refreshToken) {
      try {
        await apiFetch('/api/v1/authentications', {
          method: 'DELETE',
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        // tetap bersihkan sesi lokal walau token sudah kedaluwarsa
      }
    }
    clearAuthSession();
    showToast('Sesi login berhasil diakhiri');
    navigateSmooth('/login');
  };

  const cycleTheme = () => {
    const isCurrentlyDark =
      colorScheme === 'dark' ||
      (colorScheme === 'light dark' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next: ColorSchemePref = isCurrentlyDark ? 'light' : 'dark';
    setColorScheme(next);
  };

  const visibleNav = NAV_ITEMS.filter((item) => (activeRole === 'KITCHEN' ? !item.ownerOnly : true));

  return (
    <div className="min-h-dvh flex flex-col">
      <RouteAutoRestoreGuard />

      <aside
        data-testid="capstone-internal-review-bar"
        aria-label="Alat Review Internal Tim Capstone"
        className="no-print border-b-2 border-amber-400/80 bg-[#161c26] px-4 py-2 text-[#f4f1ea]"
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase text-[#161c26]">
              Internal Tim Capstone
            </span>
            <span className="text-slate-200">
              Ruang review revisi UI/UX tim (bukan fitur aplikasi True Fresh Catering)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="btn-open-team-guide"
              onClick={() => openGuide({ audience: 'TIM', route: location.pathname })}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500/70 bg-white/5 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:bg-white/15"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-300" />
              <span>Panduan Tim</span>
            </button>
            <button
              type="button"
              data-testid="btn-open-review-hub"
              onClick={() => navigateSmooth('/review-hub')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                location.pathname === '/review-hub'
                  ? 'bg-amber-400 text-[#161c26]'
                  : 'border border-amber-400/60 bg-white/10 text-amber-200 hover:bg-white/15'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Papan Review Tim</span>
            </button>
            <button
              type="button"
              data-testid="btn-top-review-drawer"
              onClick={() => setReviewDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 text-xs font-extrabold text-[#161c26] transition hover:bg-amber-300"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>Review Halaman Ini</span>
            </button>
          </div>
        </div>
      </aside>

      <header className="no-print sticky top-0 z-30 border-b border-[var(--divider-soft)] bg-[var(--surface-canvas)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-3 md:flex-nowrap">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => navigateSmooth(activeRole === 'KITCHEN' ? '/kitchen' : '/')}
              className="flex shrink-0 items-center gap-2.5 text-left"
            >
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-pandan-deep)] font-serif text-base font-bold text-[#f6e6b4]">
                TF
              </span>
              <div>
                <p className="font-serif text-sm font-bold leading-tight">True Fresh Catering</p>
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {authUser ? `${authUser.fullname} (${authUser.role})` : 'Bali Ops · Prototipe Review Tim'}
                </p>
              </div>
            </button>

            {isPulled && (
              <span className="shrink-0 rounded-full bg-[var(--surface-tint-spice)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-spice)]">
                Data Sementara ({pulledCount} pesanan)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Quick Role Switcher"
              className="inline-flex rounded-xl bg-[var(--surface-step-1)] p-1 text-xs font-semibold"
            >
              <button
                type="button"
                onClick={() => handleRoleSwitch('OWNER')}
                aria-pressed={activeRole === 'OWNER'}
                className={`rounded-lg px-2.5 py-1 transition ${
                  activeRole === 'OWNER'
                    ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Mode Owner
              </button>
              <button
                type="button"
                onClick={() => handleRoleSwitch('KITCHEN')}
                aria-pressed={activeRole === 'KITCHEN'}
                className={`rounded-lg px-2.5 py-1 transition ${
                  activeRole === 'KITCHEN'
                    ? 'bg-[var(--accent-pandan)] text-[var(--accent-pandan-ink)]'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Mode Dapur
              </button>
            </div>

            <button
              type="button"
              data-testid="btn-start-spotlight-tour"
              onClick={startSpotlightTour}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-400/20 px-2.5 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-amber-400/30"
              title="Mulai Tur Klik Interaktif di Halaman Ini"
            >
              <MousePointerClick className="h-3.5 w-3.5 text-[var(--accent-spice)]" />
              <span>Tur Klik</span>
            </button>

            <button
              type="button"
              data-testid="btn-open-guide"
              onClick={() => openGuide({ audience: 'UMKM', route: location.pathname })}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-tint-emerald)] px-3 py-2 text-xs font-bold text-[var(--accent-pandan)] hover:opacity-90"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Panduan</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label="Toggle mode malam lembut"
              title="Toggle Mode Malam Lembut (20:00–22:00 WITA)"
              className="rounded-xl bg-[var(--surface-step-1)] p-2 text-[var(--ink-primary)] hover:bg-[var(--surface-tint-emerald)]"
            >
              {colorScheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {authUser ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-1)] px-3 py-2 text-xs font-semibold hover:bg-rose-500/15 hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateSmooth('/login')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-step-1)] px-3 py-2 text-xs font-semibold hover:bg-[var(--surface-tint-emerald)]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">UI Login</span>
              </button>
            )}
          </div>
        </div>

        <div className="tf-nav-scroll mx-auto max-w-7xl overflow-x-auto px-4 pb-1">
          <nav className="tf-nav" aria-label="Navigasi Utama">
            <ul>
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <li key={item.to} data-active={active ? 'true' : 'false'}>
                    <a
                      href={item.to}
                      aria-current={active ? 'page' : undefined}
                      aria-selected={active}
                      onClick={(e) => {
                        e.preventDefault();
                        navigateSmooth(item.to);
                      }}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-semibold transition ${
                        active ? 'text-[var(--accent-pandan)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24">{children}</main>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 left-5 z-40 max-w-md rounded-xl bg-[var(--accent-pandan-deep)] px-4 py-3 text-xs font-semibold text-[#f6e6b4] shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      <div className="no-print">
        <FloatingReviewDrawer />
      </div>
    </div>
  );
}