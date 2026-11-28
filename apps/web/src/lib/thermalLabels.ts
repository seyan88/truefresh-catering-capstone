import type { OrderDTO } from '@truefresh/shared';

export interface ThermalLabelItem {
  orderId: string;
  customerName: string;
  phone?: string;
  address: string;
  deliverySlot: string;
  packageName: string;
  quantity: number;
  serviceDate: string;
  permanentDietaryNote: string;
  daySpecialNote: string;
  generalNote: string;
  itemIndex: number;
  itemTotal: number;
}

export interface ThermalOrderGroup {
  orderId: string;
  customerName: string;
  address: string;
  deliverySlot: string;
  serviceDate: string;
  totalBoxes: number;
  labels: ThermalLabelItem[];
}

/**
 * Mengubah satu OrderDTO menjadi daftar stiker thermal per item paket.
 * Melewati jadwal yang bertanda OFF untuk tanggal terkait.
 */
export function orderToThermalLabels(
  order: OrderDTO,
  serviceDateOverride?: string,
): ThermalLabelItem[] {
  const targetDate = serviceDateOverride || order.deliveryDate;
  const activeItems = order.items
    .map((it) => {
      const matchingDay = it.scheduleDays.find((d) => d.serviceDate === targetDate);
      const fallbackDay = it.scheduleDays[0];
      const dayRef = matchingDay ?? fallbackDay;
      if (matchingDay && matchingDay.isOff) {
        return null;
      }
      if (!matchingDay && fallbackDay?.isOff && it.scheduleDays.length === 1) {
        return null;
      }
      const qty = matchingDay ? matchingDay.quantity : it.quantity;
      if (qty <= 0) return null;

      return {
        packageName: it.packageName,
        quantity: qty,
        serviceDate: targetDate,
        daySpecialNote: dayRef?.daySpecialNote || '',
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const itemTotal = activeItems.length;
  return activeItems.map((it, idx) => ({
    orderId: order.id,
    customerName: order.customerName,
    phone: order.phone,
    address: order.address,
    deliverySlot: order.deliverySlot,
    packageName: it.packageName,
    quantity: it.quantity,
    serviceDate: it.serviceDate,
    permanentDietaryNote: order.permanentDietaryNote,
    daySpecialNote: it.daySpecialNote,
    generalNote: order.specialNotes,
    itemIndex: idx + 1,
    itemTotal,
  }));
}

/**
 * Mengelompokkan stiker flat secara ketat berdasarkan orderId
 * agar pencetakan dan pratinjau studio selalu terpisah per pesanan.
 */
export function groupLabelsByOrder(
  labels: Array<Omit<ThermalLabelItem, 'itemIndex' | 'itemTotal'> & Partial<Pick<ThermalLabelItem, 'itemIndex' | 'itemTotal'>>>,
): ThermalOrderGroup[] {
  const map = new Map<string, ThermalLabelItem[]>();
  const orderSequence: string[] = [];

  for (const raw of labels) {
    const bucket = map.get(raw.orderId);
    const normalized: ThermalLabelItem = {
      ...raw,
      itemIndex: raw.itemIndex ?? 1,
      itemTotal: raw.itemTotal ?? 1,
    };
    if (!bucket) {
      map.set(raw.orderId, [normalized]);
      orderSequence.push(raw.orderId);
    } else {
      bucket.push(normalized);
    }
  }

  return orderSequence.map((orderId) => {
    const rawItems = map.get(orderId) ?? [];
    const total = rawItems.length;
    const itemsWithIndex = rawItems.map((it, idx) => ({
      ...it,
      itemIndex: idx + 1,
      itemTotal: total,
    }));
    const first = itemsWithIndex[0];
    const totalBoxes = itemsWithIndex.reduce((sum, it) => sum + it.quantity, 0);

    return {
      orderId,
      customerName: first?.customerName ?? '-',
      address: first?.address ?? '',
      deliverySlot: first?.deliverySlot ?? 'PAGI',
      serviceDate: first?.serviceDate ?? '',
      totalBoxes,
      labels: itemsWithIndex,
    };
  });
}
