import { Injectable, inject, signal } from '@angular/core';
import { Batch, BatchStatus, ReceiveBatchRequest } from '../interface/batch.interface';
import { ApiService, str } from './api.service';
import { DataSyncService, type Loadable } from './data-sync.service';

/** "Today" for expiry maths (the server works batch status out itself). */
export const TODAY_REF = new Date();

/** Default near-expiry threshold in days (BR-EXP-01 — 90/60/30 tiers). */
export const NEAR_EXPIRY_DAYS = 90;

const MS_PER_DAY = 86_400_000;

/** Whole days from today to the given expiry date (negative = expired). */
export function daysToExpiry(expiryIso: string): number {
  const [y, m, d] = expiryIso.slice(0, 10).split('-').map(Number);
  const expiry = new Date(y, (m || 1) - 1, d || 1);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((expiry.getTime() - today.getTime()) / MS_PER_DAY);
}

/** Batch as GET /api/stock/batches returns it. */
interface BatchDto {
  id: number;
  medicineId: number;
  medicineName: string;
  packUnitId: number;
  packLabel: string;
  batchNo: string;
  mfgDate: string | null;
  expiryDate: string;
  daysToExpiry: number;
  mrp: number;
  sellingPrice: number;
  costPrice: number;
  /** Loose units. */
  qtyOnHand: number;
  packs: number;
  unitsPerPack: number;
  saleUnit: string;
  packType: string;
  qtyLabel: string;
  stockValue: number;
  barcode: string | null;
  rack: string | null;
  supplierId: number | null;
  supplierName: string | null;
  grnNumber: string | null;
  status: BatchStatus;
  blockReason: string | null;
}

const toBatch = (b: BatchDto): Batch => ({
  id: b.id,
  medicineId: b.medicineId,
  medicineName: b.medicineName,
  packUnitId: b.packUnitId,
  packLabel: b.packLabel,
  batchNo: b.batchNo,
  mfgDate: str(b.mfgDate),
  expiryDate: b.expiryDate,
  mrp: b.mrp,
  sellingPrice: b.sellingPrice,
  costPrice: b.costPrice,
  barcode: b.barcode ?? undefined,
  rack: b.rack ?? undefined,
  qtyOnHand: b.qtyOnHand,
  packs: b.packs,
  unitsPerPack: b.unitsPerPack || 1,
  saleUnit: b.saleUnit,
  packType: b.packType,
  qtyLabel: b.qtyLabel,
  stockValue: b.stockValue,
  supplierName: str(b.supplierName),
  grnNumber: str(b.grnNumber),
  status: b.status,
  blockReason: b.blockReason ?? undefined,
});

/** Stock already on the shelf when the store starts (POST /api/stock/opening). */
export interface OpeningStockRequest {
  medicineId: number;
  packUnitId: number;
  batchNo: string;
  mfgDate?: string;
  expiryDate: string;
  mrp: number;
  sellingPrice?: number;
  costPrice: number;
  /** Packs (opening stock is entered in packs). */
  qty: number;
  rack?: string;
}

/**
 * Batches (with stock on hand, status and expiry worked out by the server),
 * cached in a signal so screens can read them synchronously. Every stock
 * change happens on the server; after one, the affected caches are reloaded.
 */
@Injectable({ providedIn: 'root' })
export class BatchService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly _items = signal<Batch[]>([]);
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<BatchDto[]>('stock/batches', { includeEmpty: true });
    this._items.set(rows.map(toBatch));
  }

  /** FEFO order — earliest expiry first (BR-BAT-04). */
  getAll(): Batch[] {
    return [...this._items()].sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
  }

  getById(id: number): Batch | undefined {
    return this._items().find((b) => b.id === id);
  }

  /** Batches for a given medicine (batch picker in Stock Adjustment). */
  getByMedicine(medicineId: number): Batch[] {
    return this.getAll().filter((b) => b.medicineId === medicineId);
  }

  /** REQ-BAT-04 — manually block a batch with a mandatory reason. */
  async block(id: number, reason: string): Promise<void> {
    await this.api.post(`stock/batches/${id}/block`, { reason });
    await this.sync.refresh('batch', 'inventory');
  }

  async unblock(id: number): Promise<void> {
    await this.api.post(`stock/batches/${id}/unblock`);
    await this.sync.refresh('batch', 'inventory');
  }

  /** REQ-EXP-08 — write off unreturnable expired stock (loss provisioning). */
  async writeOff(id: number, reason = 'Expired stock written off'): Promise<void> {
    await this.api.post(`stock/batches/${id}/write-off`, { reason });
    await this.sync.refresh('batch', 'inventory');
  }

  /** Purchase return — `qty` is loose units sent back to the supplier. */
  async returnToSupplier(id: number, qty: number, reason: string, date?: string): Promise<void> {
    await this.api.post(`stock/batches/${id}/return`, { qty, reason, date });
    await this.sync.refresh('batch', 'inventory', 'supplier');
  }

  /** Physical count — sets the batch to the loose units actually on the shelf. */
  async adjust(batchId: number, countedQty: number, reason: string): Promise<void> {
    await this.api.post('stock/adjustments', { batchId, countedQty, reason });
    await this.sync.refresh('batch', 'inventory');
  }

  /** Opening stock for a medicine pack. */
  async opening(r: OpeningStockRequest): Promise<void> {
    await this.api.post('stock/opening', {
      medicineId: r.medicineId,
      packUnitId: r.packUnitId,
      batchNo: r.batchNo,
      mfgDate: r.mfgDate,
      expiryDate: r.expiryDate,
      mrp: r.mrp,
      sellingPrice: r.sellingPrice,
      costPrice: r.costPrice,
      qty: r.qty,
      rack: r.rack,
    });
    await this.sync.refresh('batch', 'inventory', 'medicine');
  }

  /** Stock changes are made by the server (posting a stock-in); kept for old callers. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  receive(_r: ReceiveBatchRequest): void {
    // stock changes are made by the server
  }

  /** Stock changes are made by the server (posting a sale); kept for old callers. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  issue(_id: number, _qty: number): void {
    // stock changes are made by the server
  }
}
