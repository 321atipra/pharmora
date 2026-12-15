import { inject, Injectable, signal } from '@angular/core';
import { BatchService } from './batch.service';
import { ApiService, str } from './api.service';
import { DataSyncService, type Loadable } from './data-sync.service';
import { lineMoney, round2 } from '../utils/bill-math';
import {
  GstSummaryRow,
  PaymentMode,
  SaleBatch,
  SaleItem,
  SalesInvoice,
  SalesInvoiceStatus,
  SaveSaleRequest,
  ScheduleType,
} from '../interface/sales.interface';

/** Line of a bill as GET /api/sales returns it. */
interface SaleItemDto {
  id: number;
  medicineId: number;
  medicineName: string;
  scheduleType: string;
  batchId: number;
  batchNo: string;
  expiryDate: string;
  packLabel: string;
  packType: string;
  saleUnit: string;
  hsnCode: string | null;
  /** Loose units. */
  qty: number;
  unitsPerPack: number;
  qtyLabel: string;
  /** Price per pack, GST included. */
  rate: number;
  mrp: number;
  discountPct: number;
  gstRate: number;
  /** Charged, GST included, after the line discount. */
  lineTotal: number;
  taxableValue: number;
  gstAmount: number;
}

/** Bill as GET /api/sales returns it. */
interface SaleDto {
  id: number;
  invoiceNumber: string | null;
  invoiceDate: string;
  createdAt: string;
  customerId: number | null;
  customerName: string;
  customerPhone: string | null;
  doctorId: number | null;
  doctorName: string | null;
  prescriptionNo: string | null;
  paymentMode: string;
  paidAmount: number;
  balanceDue: number;
  status: string;
  subTotal: number;
  itemDiscount: number;
  billDiscount: number;
  taxableTotal: number;
  gstTotal: number;
  gstSummary: GstSummaryRow[];
  roundOff: number;
  grandTotal: number;
  cancelReason: string | null;
  items: SaleItemDto[];
}

const toItem = (i: SaleItemDto): SaleItem => ({
  medicineId: i.medicineId,
  medicineName: i.medicineName,
  batchNo: i.batchNo,
  batchId: i.batchId,
  packLabel: i.packLabel,
  packType: i.packType,
  saleUnit: i.saleUnit,
  unitsPerPack: i.unitsPerPack || 1,
  qtyLabel: i.qtyLabel,
  hsnCode: i.hsnCode,
  expiryDate: i.expiryDate,
  scheduleType: i.scheduleType as ScheduleType,
  qty: i.qty,
  mrp: i.rate,
  printedMrp: i.mrp,
  discountPct: i.discountPct,
  gstSlab: i.gstRate,
  lineTotal: i.lineTotal,
  taxableValue: i.taxableValue,
  gstAmount: i.gstAmount,
});

const toInvoice = (s: SaleDto): SalesInvoice => ({
  id: s.id,
  invoiceNumber: s.invoiceNumber ?? `BILL-${s.id}`,
  invoiceDate: s.invoiceDate,
  createdAt: s.createdAt,
  customerId: s.customerId,
  customerName: s.customerName,
  items: s.items.map(toItem),
  subTotal: s.subTotal,
  itemDiscount: s.itemDiscount,
  billDiscount: s.billDiscount,
  discountTotal: round2(s.itemDiscount + s.billDiscount),
  taxableTotal: s.taxableTotal,
  gstTotal: s.gstTotal,
  gstSummary: s.gstSummary ?? [],
  roundOff: s.roundOff,
  grandTotal: s.grandTotal,
  paymentMode: s.paymentMode as PaymentMode,
  paidAmount: s.paidAmount,
  balanceDue: s.balanceDue,
  status: s.status as SalesInvoiceStatus,
  cancelReason: s.cancelReason ?? undefined,
  prescriptionRef:
    s.doctorId || s.prescriptionNo
      ? {
          doctorId: s.doctorId,
          doctorName: str(s.doctorName),
          prescriptionNo: str(s.prescriptionNo),
        }
      : undefined,
});

/** Exactly the fields SaveSaleDto accepts (the API rejects unknown ones). */
const toBody = (r: SaveSaleRequest) => ({
  status: r.status,
  invoiceDate: r.invoiceDate,
  customerId: r.customerId,
  customerName: r.customerName,
  doctorId: r.doctorId,
  prescriptionNo: r.prescriptionNo,
  paymentMode: r.paymentMode,
  paidAmount: r.paidAmount,
  billDiscount: r.billDiscount,
  items: r.items.map((i) => ({
    batchId: i.batchId,
    qty: i.qty,
    discountPct: i.discountPct,
  })),
});

const todayIso = (): string => {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
};

/**
 * Sales bills from the API, cached in a signal so screens can read them
 * synchronously. The server prices every line, numbers the invoice, takes
 * stock and checks Rx / credit rules; errors are thrown to the caller.
 */
@Injectable({ providedIn: 'root' })
export class SalesService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly batchService = inject(BatchService);

  private readonly _invoices = signal<SalesInvoice[]>([]);
  readonly items = this._invoices.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<SaleDto[]>('sales');
    this._invoices.set(rows.map(toInvoice));
  }

  getAll(): SalesInvoice[] {
    return this._invoices();
  }

  getById(id: number): SalesInvoice | undefined {
    return this._invoices().find((i) => i.id === id);
  }

  /**
   * BR-SAL-01 / BRD 7.1 — sellable batches from the Batch Inventory cache
   * (same rows as GET sales/sellable-batches; availableQty is loose units),
   * earliest expiry first (FEFO). Expired, blocked and empty batches are
   * never offered. packUnitId limits the list to one pack size. The server
   * re-checks the batch when the bill is saved.
   */
  getSellableBatches(medicineId: number, packUnitId?: number): SaleBatch[] {
    const today = todayIso();
    return this.batchService
      .getAll()
      .filter(
        (b) =>
          b.medicineId === medicineId &&
          (b.status === 'Active' || b.status === 'Near Expiry') &&
          b.qtyOnHand > 0 &&
          b.expiryDate >= today &&
          (packUnitId === undefined || b.packUnitId === packUnitId),
      )
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate) || a.id - b.id)
      .map((b) => ({
        batchId: b.id,
        batchNo: b.batchNo,
        expiryDate: b.expiryDate,
        availableQty: b.qtyOnHand,
        unitsPerPack: b.unitsPerPack,
        saleUnit: b.saleUnit,
        packType: b.packType,
        qtyLabel: b.qtyLabel,
        mrp: b.mrp,
        sellingPrice: b.sellingPrice ?? b.mrp,
        unitPrice: round2((b.sellingPrice ?? b.mrp) / Math.max(1, b.unitsPerPack)),
        nearExpiry: b.status === 'Near Expiry',
        packUnitId: b.packUnitId,
        packLabel: b.packLabel,
        blocked: false,
      }));
  }

  /** BR-SAL-01 — FEFO batch: earliest expiry, sellable, in stock. */
  getFefoBatch(medicineId: number, packUnitId?: number): SaleBatch | undefined {
    return this.getSellableBatches(medicineId, packUnitId)[0];
  }

  /** Holds a bill (no stock change) or finalises it as Paid / Credit. */
  async create(payload: SaveSaleRequest): Promise<SalesInvoice> {
    const saved = toInvoice(await this.api.post<SaleDto>('sales', toBody(payload)));
    await this.afterSave(saved);
    return saved;
  }

  /** Edits a held bill; status Paid / Credit finalises it. */
  async update(id: number, payload: SaveSaleRequest): Promise<SalesInvoice> {
    const saved = toInvoice(
      await this.api.put<SaleDto>(`sales/${id}`, toBody(payload)),
    );
    await this.afterSave(saved);
    return saved;
  }

  /** Held bills carry line items without deducting stock (BR-SAL-08/11). */
  hold(payload: SaveSaleRequest, heldId?: number): Promise<SalesInvoice> {
    const body: SaveSaleRequest = { ...payload, status: 'Held' };
    return heldId ? this.update(heldId, body) : this.create(body);
  }

  async cancel(id: number, reason: string): Promise<SalesInvoice> {
    const saved = toInvoice(
      await this.api.post<SaleDto>(`sales/${id}/cancel`, { reason }),
    );
    this.upsert(saved);
    await this.refreshAfterStockChange();
    return saved;
  }

  /** Deletes a held bill. */
  async delete(id: number): Promise<void> {
    await this.api.delete(`sales/${id}`);
    this._invoices.update((list) => list.filter((i) => i.id !== id));
  }

  /**
   * What the customer pays for a line (GST included, after the line
   * discount) — the server's maths: qty is loose units, mrp is per pack.
   */
  lineTotal(item: {
    qty: number;
    mrp: number;
    unitsPerPack?: number;
    discountPct: number;
    gstSlab: number;
  }): number {
    return lineMoney({
      qty: item.qty,
      rate: item.mrp,
      unitsPerPack: item.unitsPerPack ?? 1,
      discountPct: item.discountPct,
      gstRate: item.gstSlab,
    }).total;
  }

  private async afterSave(saved: SalesInvoice): Promise<void> {
    this.upsert(saved);
    if (saved.status !== 'Held') await this.refreshAfterStockChange();
  }

  /** The bill is already saved: a failed reload must not look like a failed save. */
  private refreshAfterStockChange(): Promise<void> {
    return this.sync
      .refresh('sales', 'batch', 'inventory', 'customer', 'notification')
      .catch(() => undefined);
  }

  private upsert(saved: SalesInvoice): void {
    this._invoices.update((list) =>
      list.some((i) => i.id === saved.id)
        ? list.map((i) => (i.id === saved.id ? saved : i))
        : [saved, ...list],
    );
  }
}

export type { SaleItem };
