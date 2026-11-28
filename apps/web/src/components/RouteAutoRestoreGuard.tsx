import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { isOrderRelatedRoute } from '@truefresh/shared';
import { useWaPullSandboxStore } from '../stores/useWaPullSandboxStore';
import { useUiStore } from '../stores/useUiStore';

/**
 * Memantau perpindahan rute:
 * - Rute operasional terkait (/, /orders, /thermal-studio, /kitchen, /finance) -> pertahankan tarikan WA dummy
 * - Rute tidak terkait (/analytics, /review-hub, /login) -> otomatis restore ke kondisi kosong sebelum tarik diklik
 */
export function RouteAutoRestoreGuard() {
  const location = useLocation();
  const prevPathRef = useRef<string>(location.pathname);
  const isPulled = useWaPullSandboxStore((s) => s.isPulled);
  const restoreToBaseline = useWaPullSandboxStore((s) => s.restoreToBaseline);
  const showToast = useUiStore((s) => s.showToast);

  useEffect(() => {
    const prevPath = prevPathRef.current;
    const nextPath = location.pathname;
    prevPathRef.current = nextPath;

    if (prevPath !== nextPath && !isOrderRelatedRoute(nextPath) && isPulled) {
      restoreToBaseline();
      showToast('Pindah ke halaman non-pesanan: data tarikan WA dummy otomatis di-restore ke kondisi awal.');
    }
  }, [location.pathname, isPulled, restoreToBaseline, showToast]);

  return null;
}
