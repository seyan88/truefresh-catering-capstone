import type { DeliverySlot, OrderCreateSchema, OrderDTO, PackageName } from '@truefresh/shared';
import type { z } from 'zod';
import { BaseApiService } from './baseApi.service';

export type CreateOrderPayload = z.infer<typeof OrderCreateSchema>;

export interface WaParseResult {
  patternDetected: string;
  customerName: string;
  phone: string;
  address: string;
  deliveryDate: string;
  deliverySlot: DeliverySlot;
  ongkirIdr: number;
  specialNotes: string;
  items: Array<{ packageName: PackageName; quantity: number; unitPriceIdr: number }>;
}

/**
 * Frontend OOP Service untuk modul Antrean Pesanan & WA Parser.
 * Menghasilkan Idempotency-Key unik untuk operasi createOrder agar double-click tidak membuat pesanan ganda.
 */
export class OrderApiService extends BaseApiService {
  listOrders(params?: { status?: string; date?: string }): Promise<OrderDTO[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.date) qs.set('date', params.date);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request<OrderDTO[]>(`/api/v1/orders${suffix}`);
  }

  createOrder(payload: CreateOrderPayload, idempotencyKey?: string): Promise<OrderDTO> {
    const key =
      idempotencyKey ??
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`);
    return this.request<OrderDTO>(
      '/api/v1/orders',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      key,
    );
  }

  approveOrder(orderId: string): Promise<OrderDTO> {
    return this.request<OrderDTO>(`/api/v1/orders/${encodeURIComponent(orderId)}/approve`, {
      method: 'POST',
    });
  }

  parseWaText(rawText: string): Promise<WaParseResult> {
    return this.request<WaParseResult>('/api/v1/orders/parse-wa', {
      method: 'POST',
      body: JSON.stringify({ rawText }),
    });
  }

  pullWaDummy(targetDate: string): Promise<{ targetDate: string; pulledCount: number; orders: OrderDTO[] }> {
    return this.request('/api/v1/orders/pull-wa-dummy', {
      method: 'POST',
      body: JSON.stringify({ targetDate }),
    });
  }
}

export const orderApiService = new OrderApiService();
