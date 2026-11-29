import { create } from 'zustand';
import {
  DEFAULT_PACKAGE_PRICES,
  type DeliverySlot,
  type OrderDTO,
  type OrderItemDTO,
  type PackageName,
} from '@truefresh/shared';

interface WaPullSandboxState {
  pulledDate: string | null;
  isPulled: boolean;
  pulledOrders: OrderDTO[];
  setPulledBatch: (date: string, orders: OrderDTO[]) => void;
  addManualSandboxOrder: (order: Omit<OrderDTO, 'id' | 'customerId' | 'createdAt' | 'isSandbox'>) => void;
  updateSandboxOrder: (orderId: string, updater: (prev: OrderDTO) => OrderDTO) => void;
  addItemToOrder: (orderId: string, packageName: PackageName, quantity: number) => void;
  removeItemFromOrder: (orderId: string, itemId: string) => void;
  changeItemPackage: (orderId: string, itemId: string, newPackage: PackageName, quantity?: number) => void;
  toggleApproveSandboxOrder: (orderId: string) => void;
  toggleScheduleDayOff: (orderId: string, itemId: string, serviceDate: string) => void;
  deleteSandboxOrder: (orderId: string) => void;
  restoreToBaseline: () => void;
}

function recomputeTotal(items: OrderItemDTO[], ongkirIdr: number): number {
  const subtotal = items.reduce((sum, it) => sum + it.quantity * it.unitPriceIdr, 0);
  return subtotal + ongkirIdr;
}

function computeSandboxFingerprint(
  draft: Pick<OrderDTO, 'customerName' | 'phone' | 'deliveryDate' | 'deliverySlot' | 'ongkirIdr' | 'items'>,
): string {
  const itemSig = [...draft.items]
    .map((it) => `${it.packageName}:${it.quantity}`)
    .sort()
    .join(',');
  return [
    draft.customerName.trim().toLowerCase(),
    draft.phone.trim(),
    draft.deliveryDate,
    draft.deliverySlot,
    String(draft.ongkirIdr),
    itemSig,
  ].join('|');
}

/**
 * Ephemeral WA Pull Sandbox Store.
 * Otomatis di-restore ke kondisi baseline kosong oleh RouteAutoRestoreGuard
 * ketika pengguna berpindah ke rute tidak terkait (/analytics, /review-hub, /login).
 */
export const useWaPullSandboxStore = create<WaPullSandboxState>((set) => ({
  pulledDate: null,
  isPulled: false,
  pulledOrders: [],

  setPulledBatch: (date, orders) =>
    set({
      pulledDate: date,
      isPulled: true,
      pulledOrders: orders.map((o) => ({ ...o, isSandbox: true })),
    }),

  addManualSandboxOrder: (draft) =>
    set((state) => {
      // Cegah double-submit race condition di frontend dalam jeda 5 detik
      const nowMs = Date.now();
      const targetFp = computeSandboxFingerprint(draft);
      const isRapidDuplicate = state.pulledOrders.some((existing) => {
        const createdMs = Date.parse(existing.createdAt);
        if (Number.isNaN(createdMs) || nowMs - createdMs > 5000) return false;
        return computeSandboxFingerprint(existing) === targetFp;
      });
      if (isRapidDuplicate) {
        return state;
      }

      const id = `wa-manual-${nowMs}`;
      const itemsWithIds: OrderItemDTO[] = draft.items.map((it, idx) => ({
        ...it,
        id: it.id || `${id}-item-${idx}`,
        unitPriceIdr: it.unitPriceIdr || DEFAULT_PACKAGE_PRICES[it.packageName],
      }));
      const next: OrderDTO = {
        ...draft,
        id,
        customerId: `cust-${id}`,
        createdAt: new Date().toISOString(),
        isSandbox: true,
        items: itemsWithIds,
        totalIdr: recomputeTotal(itemsWithIds, draft.ongkirIdr),
      };
      return {
        isPulled: true,
        pulledDate: state.pulledDate ?? draft.deliveryDate,
        pulledOrders: [next, ...state.pulledOrders],
      };
    }),

  updateSandboxOrder: (orderId, updater) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.map((o) => {
        if (o.id !== orderId) return o;
        const updated = updater(o);
        return { ...updated, totalIdr: recomputeTotal(updated.items, updated.ongkirIdr) };
      }),
    })),

  addItemToOrder: (orderId, packageName, quantity) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.map((o) => {
        if (o.id !== orderId) return o;
        const unitPriceIdr = DEFAULT_PACKAGE_PRICES[packageName];
        const newItem: OrderItemDTO = {
          id: `item-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          packageId: packageName === 'Nasi kotak' ? 'pkg-1' : packageName === 'Paket Super Hemat' ? 'pkg-2' : 'pkg-3',
          packageName,
          quantity: Math.max(1, quantity),
          unitPriceIdr,
          scheduleDays: [
            {
              id: `day-${Date.now()}`,
              serviceDate: o.deliveryDate,
              quantity: Math.max(1, quantity),
              isOff: false,
              daySpecialNote: '',
            },
          ],
        };
        const items = [...o.items, newItem];
        return { ...o, items, totalIdr: recomputeTotal(items, o.ongkirIdr) };
      }),
    })),

  removeItemFromOrder: (orderId, itemId) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.map((o) => {
        if (o.id !== orderId || o.items.length <= 1) return o;
        const items = o.items.filter((it) => it.id !== itemId);
        return { ...o, items, totalIdr: recomputeTotal(items, o.ongkirIdr) };
      }),
    })),

  changeItemPackage: (orderId, itemId, newPackage, quantity) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.map((o) => {
        if (o.id !== orderId) return o;
        const items = o.items.map((it) => {
          if (it.id !== itemId) return it;
          const nextQty = quantity !== undefined ? Math.max(1, quantity) : it.quantity;
          return {
            ...it,
            packageName: newPackage,
            unitPriceIdr: DEFAULT_PACKAGE_PRICES[newPackage],
            quantity: nextQty,
            scheduleDays: it.scheduleDays.map((d) => ({
              ...d,
              quantity: d.isOff ? 0 : nextQty,
            })),
          };
        });
        return { ...o, items, totalIdr: recomputeTotal(items, o.ongkirIdr) };
      }),
    })),

  toggleApproveSandboxOrder: (orderId) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: o.status === 'CONFIRMED' ? 'DRAFT_PENDING_REVIEW' : 'CONFIRMED',
            }
          : o,
      ),
    })),

  toggleScheduleDayOff: (orderId, itemId, serviceDate) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.map((o) => {
        if (o.id !== orderId) return o;
        const items = o.items.map((it) => {
          if (it.id !== itemId) return it;
          const scheduleDays = it.scheduleDays.map((d) =>
            d.serviceDate === serviceDate
              ? { ...d, isOff: !d.isOff, quantity: !d.isOff ? 0 : it.quantity }
              : d,
          );
          return { ...it, scheduleDays };
        });
        return { ...o, items };
      }),
    })),

  deleteSandboxOrder: (orderId) =>
    set((state) => ({
      pulledOrders: state.pulledOrders.filter((o) => o.id !== orderId),
    })),

  restoreToBaseline: () =>
    set({
      pulledDate: null,
      isPulled: false,
      pulledOrders: [],
    }),
}));

export function getSlotLabel(slot: DeliverySlot): string {
  if (slot === 'PAGI') return 'Pagi (09:00 WITA)';
  if (slot === 'SIANG') return 'Siang (12:00 WITA)';
  return 'Sore (17:00 WITA)';
}
