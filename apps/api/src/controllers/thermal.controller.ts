import type { Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { DELIVERY_SLOTS, type DeliverySlot } from '@truefresh/shared';
import { BaseController } from '../core/BaseController.js';
import { todayIsoWita } from '../db/seed.js';

/**
 * OOP Controller untuk modul Studio Stiker Thermal & Kalibrasi Printer.
 */
export class ThermalController extends BaseController {
  constructor(private readonly db: DatabaseSync) {
    super();
  }

  readonly getLabels = (req: Request, res: Response): void => {
    const qDate = typeof req.query.date === 'string' ? req.query.date : undefined;
    const qSlot = typeof req.query.slot === 'string' ? req.query.slot : undefined;
    const targetDate = qDate && /^\d{4}-\d{2}-\d{2}$/.test(qDate) ? qDate : todayIsoWita();
    const slotFilter = DELIVERY_SLOTS.includes(qSlot as DeliverySlot) ? qSlot : undefined;

    const sql = `
      SELECT o.id AS order_id, o.delivery_slot, o.special_notes,
             c.name AS customer_name, c.phone AS phone, c.address, c.permanent_dietary_note,
             mp.name AS package_name,
             osd.service_date, osd.quantity, osd.day_special_note
      FROM order_schedule_days osd
      JOIN order_items oi ON oi.id = osd.order_item_id
      JOIN orders o ON o.id = oi.order_id
      JOIN customers c ON c.id = o.customer_id
      JOIN menu_packages mp ON mp.id = oi.package_id
      WHERE o.status = 'CONFIRMED'
        AND osd.service_date = ?
        AND osd.is_off = 0
        AND osd.quantity > 0
        ${slotFilter ? 'AND o.delivery_slot = ?' : ''}
      ORDER BY o.delivery_slot ASC, c.name ASC
    `;
    const rows = (slotFilter ? this.db.prepare(sql).all(targetDate, slotFilter) : this.db.prepare(sql).all(targetDate)) as Array<
      Record<string, unknown>
    >;
    const cal = this.db.prepare('SELECT * FROM printer_calibrations WHERE id = ?').get('cal-default') as
      | Record<string, unknown>
      | undefined;

    this.ok(res, {
      date: targetDate,
      calibration: {
        printerName: String(cal?.printer_name ?? 'Thermal Sticker Bali 70x50mm'),
        printerWidthMm: Number(cal?.printer_width_mm ?? 70),
        printerHeightMm: Number(cal?.printer_height_mm ?? 50),
        offsetXMm: Number(cal?.offset_x_mm ?? 0),
        offsetYMm: Number(cal?.offset_y_mm ?? 0),
      },
      labels: rows.map((r) => ({
        orderId: String(r.order_id),
        customerName: String(r.customer_name),
        phone: String(r.phone ?? ''),
        address: String(r.address ?? ''),
        deliverySlot: String(r.delivery_slot),
        packageName: String(r.package_name),
        quantity: Number(r.quantity),
        serviceDate: String(r.service_date),
        permanentDietaryNote: String(r.permanent_dietary_note ?? ''),
        daySpecialNote: String(r.day_special_note ?? ''),
        generalNote: String(r.special_notes ?? ''),
      })),
    });
  };

  readonly putCalibration = (req: Request, res: Response): void => {
    const { offsetXMm, offsetYMm, printerWidthMm, printerHeightMm } = req.body as {
      offsetXMm: number;
      offsetYMm: number;
      printerWidthMm: number;
      printerHeightMm: number;
    };
    this.db
      .prepare(
        `UPDATE printer_calibrations
         SET offset_x_mm = ?, offset_y_mm = ?, printer_width_mm = ?, printer_height_mm = ?, updated_at = datetime('now')
         WHERE id = 'cal-default'`,
      )
      .run(offsetXMm, offsetYMm, printerWidthMm, printerHeightMm);

    this.ok(res, req.body);
  };
}
