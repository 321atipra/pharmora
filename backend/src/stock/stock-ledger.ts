import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { daysUntil, toDate } from '../common/dates';
import { dec, num, round2 } from '../common/money';
import { PackInfo, unitsValue } from './units';

type Tx = Prisma.TransactionClient;

/** Stored batch states. Near Expiry / Expired are worked out from the date. */
export const BATCH_STATE = {
  ACTIVE: 'Active',
  BLOCKED: 'Blocked',
  WRITTEN_OFF: 'Written Off',
} as const;

export const MOVEMENT = {
  OPENING: 'Opening',
  PURCHASE: 'Purchase',
  SALE: 'Sale',
  SALES_RETURN: 'Sales Return',
  PURCHASE_RETURN: 'Purchase Return',
  ADJUSTMENT: 'Adjustment',
  WRITE_OFF: 'Write Off',
} as const;

export type BatchStatus =
  'Active' | 'Near Expiry' | 'Expired' | 'Blocked' | 'Written Off';

/** Status shown for a batch: stored state first, then the expiry date. */
export function batchStatus(
  b: { state: string; expiryDate: Date },
  nearExpiryDays: number,
): BatchStatus {
  if (b.state === BATCH_STATE.WRITTEN_OFF) return 'Written Off';
  if (b.state === BATCH_STATE.BLOCKED) return 'Blocked';
  const days = daysUntil(b.expiryDate);
  if (days < 0) return 'Expired';
  if (days <= nearExpiryDays) return 'Near Expiry';
  return 'Active';
}

/** A batch can be sold when it is active, not expired and has stock. */
export const isSellable = (b: {
  state: string;
  expiryDate: Date;
  qtyOnHand: number;
}): boolean =>
  b.state === BATCH_STATE.ACTIVE &&
  daysUntil(b.expiryDate) >= 0 &&
  b.qtyOnHand > 0;

interface MovementInput {
  date: string;
  medicineId: number;
  batchId: number;
  movementType: string;
  refNo: string;
  /** Loose units in / out. */
  inQty?: number;
  outQty?: number;
  /** Cost per pack used to value the movement. */
  unitCost: number;
  /** The batch's pack, to turn units into packs for the value. */
  pack: PackInfo;
  note?: string | null;
}

export async function recordMovement(tx: Tx, m: MovementInput): Promise<void> {
  const qty = (m.inQty ?? 0) + (m.outQty ?? 0);
  await tx.stockMovement.create({
    data: {
      date: toDate(m.date),
      medicineId: m.medicineId,
      batchId: m.batchId,
      movementType: m.movementType,
      refNo: m.refNo,
      inQty: m.inQty ?? 0,
      outQty: m.outQty ?? 0,
      value: dec(round2(unitsValue(qty, m.unitCost, m.pack))),
      note: m.note ?? null,
    },
  });
}

/**
 * Takes loose units off a batch. The update only matches while enough
 * stock is left, so two bills selling the last strip can't both succeed.
 */
export async function takeStock(
  tx: Tx,
  batchId: number,
  qty: number,
  label: string,
): Promise<void> {
  if (qty <= 0)
    throw new BadRequestException('Quantity must be more than zero.');
  const res = await tx.batch.updateMany({
    where: { id: batchId, qtyOnHand: { gte: qty } },
    data: { qtyOnHand: { decrement: qty } },
  });
  if (res.count === 0) {
    throw new ConflictException(`Not enough stock in batch ${label}.`);
  }
}

export async function putStock(
  tx: Tx,
  batchId: number,
  qty: number,
): Promise<void> {
  await tx.batch.update({
    where: { id: batchId },
    data: { qtyOnHand: { increment: qty } },
  });
}

export interface ReceiveInput {
  medicineId: number;
  packUnitId: number;
  batchNo: string;
  mfgDate: string | null;
  expiryDate: string;
  mrp: number;
  sellingPrice: number;
  /** Cost per pack of this receipt. */
  unitCost: number;
  /** Loose units received (packs × units per pack). */
  qty: number;
  barcode: string | null;
  rack: string | null;
  supplierId: number | null;
  grnNumber: string;
}

/**
 * Adds received units to stock. Joins an existing batch with the same
 * medicine, pack, batch number (any case), expiry and MRP that hasn't been
 * written off; the cost then becomes the weighted average. Otherwise a new
 * batch is made. Returns the batch id.
 */
export async function receiveIntoBatch(
  tx: Tx,
  r: ReceiveInput,
): Promise<number> {
  const existing = await tx.batch.findFirst({
    where: {
      medicineId: r.medicineId,
      packUnitId: r.packUnitId,
      batchNo: { equals: r.batchNo, mode: 'insensitive' },
      expiryDate: toDate(r.expiryDate),
      mrp: dec(r.mrp),
      state: { not: BATCH_STATE.WRITTEN_OFF },
    },
  });

  if (existing) {
    const onHand = existing.qtyOnHand;
    const total = onHand + r.qty;
    const cost =
      total > 0
        ? (onHand * num(existing.costPrice) + r.qty * r.unitCost) / total
        : r.unitCost;
    await tx.batch.update({
      where: { id: existing.id },
      data: {
        qtyOnHand: { increment: r.qty },
        costPrice: dec(round2(cost)),
        sellingPrice: dec(r.sellingPrice),
        barcode: r.barcode ?? existing.barcode,
        rack: r.rack ?? existing.rack,
        supplierId: r.supplierId ?? existing.supplierId,
        grnNumber: r.grnNumber,
      },
    });
    return existing.id;
  }

  const created = await tx.batch.create({
    data: {
      medicineId: r.medicineId,
      packUnitId: r.packUnitId,
      batchNo: r.batchNo.trim().toUpperCase(),
      mfgDate: r.mfgDate ? toDate(r.mfgDate) : null,
      expiryDate: toDate(r.expiryDate),
      mrp: dec(r.mrp),
      sellingPrice: dec(r.sellingPrice),
      costPrice: dec(r.unitCost),
      qtyOnHand: r.qty,
      barcode: r.barcode,
      rack: r.rack,
      supplierId: r.supplierId,
      grnNumber: r.grnNumber,
    },
  });
  return created.id;
}
