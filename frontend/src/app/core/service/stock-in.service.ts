import { inject, Injectable, signal } from '@angular/core';
import { GstSlab } from '../interface/medicine.interface';
import {
  SaveStockInRequest,
  StockIn,
  StockInDiscountType,
  StockInLine,
  StockInLineTotals,
  StockInPaymentMode,
  StockInPaymentStatus,
  StockInSummary,
} from '../interface/stock-in.interface';
import { ApiService, str } from './api.service';
import { DataSyncService, type Loadable } from './data-sync.service';

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** BRD 5.3 — line money (live preview only; the server works out the saved totals): chargeable packs × rate − discount, then GST. */
export function calcLine(line: Pick<StockInLine, 'purchaseRate' | 'discountType' | 'discountValue' | 'gstSlab' | 'batches'>): StockInLineTotals {
  const chargeableQty = line.batches.reduce((s, b) => s + (Number(b.receivedQty) || 0), 0);
  const acceptedQty = line.batches.reduce((s, b) => s + acceptedOf(b), 0);
  const gross = round2(chargeableQty * (Number(line.purchaseRate) || 0));
  const value = Number(line.discountValue) || 0;
  const discount = round2(
    Math.min(gross, line.discountType === 'Percent' ? (gross * value) / 100 : value),
  );
  const taxable = round2(gross - discount);
  const gst = round2((taxable * (Number(line.gstSlab) || 0)) / 100);
  return { chargeableQty, acceptedQty, gross, discount, taxable, gst, total: round2(taxable + gst) };
}

/** Accepted = Received + Free − Rejected (BRD 5.3). */
export function acceptedOf(b: { receivedQty: number; freeQty: number; rejectedQty: number }): number {
  return (Number(b.receivedQty) || 0) + (Number(b.freeQty) || 0) - (Number(b.rejectedQty) || 0);
}

/** BRD 6.1 — receipt totals and payment status. */
export function calcSummary(
  lines: Parameters<typeof calcLine>[0][],
  invoiceDiscount: number,
  additionalCharges: number,
  amountPaid: number,
): StockInSummary {
  const totals = lines.map(calcLine);
  const sum = (key: keyof StockInLineTotals): number => round2(totals.reduce((s, t) => s + t[key], 0));
  const taxable = sum('taxable');
  const gst = sum('gst');
  const invoiceTotal = round2(
    Math.max(0, taxable + gst + (Number(additionalCharges) || 0) - (Number(invoiceDiscount) || 0)),
  );
  const paid = round2(Number(amountPaid) || 0);
  const balanceDue = round2(invoiceTotal - paid);
  const paymentStatus: StockInPaymentStatus =
    paid <= 0 ? 'Unpaid' : balanceDue <= 0 ? 'Paid' : 'Partially Paid';
  return {
    subtotal: sum('gross'),
    lineDiscount: sum('discount'),
    invoiceDiscount: round2(Number(invoiceDiscount) || 0),
    taxable,
    gst,
    additionalCharges: round2(Number(additionalCharges) || 0),
    invoiceTotal,
    amountPaid: paid,
    balanceDue,
    paymentStatus,
  };
}

/** Stock-in as GET /api/stock-ins returns it. */
interface StockInDto {
  id: number;
  grnNumber: string;
  supplierId: number;
  supplierName: string;
  purchaseOrderId: number | null;
  poNumber: string | null;
  invoiceNo: string;
  invoiceDate: string;
  receivedDate: string;
  remarks: string | null;
  status: 'Draft' | 'Posted';
  paymentMode: string | null;
  paymentDate: string | null;
  paymentRef: string | null;
  dueDate: string | null;
  subtotal: number;
  lineDiscount: number;
  invoiceDiscount: number;
  taxable: number;
  gst: number;
  additionalCharges: number;
  invoiceTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: StockInPaymentStatus;
  postedAt: string | null;
  lines: {
    id: number;
    medicineId: number;
    medicineName: string;
    packUnitId: number;
    packLabel: string;
    purchaseRate: number;
    discountType: string;
    discountValue: number;
    gstRate: number;
    hsnCode: string;
    batches: {
      id: number;
      batchNo: string;
      mfgDate: string | null;
      expiryDate: string;
      mrp: number;
      sellingPrice: number;
      barcode: string | null;
      rack: string | null;
      receivedQty: number;
      freeQty: number;
      rejectedQty: number;
      acceptedQty: number;
      batchId: number | null;
    }[];
  }[];
}

const toStockIn = (d: StockInDto): StockIn => ({
  id: d.id,
  grnNumber: d.grnNumber,
  supplierId: d.supplierId,
  supplierName: d.supplierName,
  purchaseOrderId: d.purchaseOrderId ?? undefined,
  poNumber: d.poNumber ?? undefined,
  invoiceNo: d.invoiceNo,
  invoiceDate: d.invoiceDate,
  receivedDate: d.receivedDate,
  store: 'Main Store',
  remarks: str(d.remarks),
  lines: d.lines.map((l) => ({
    medicineId: l.medicineId,
    medicineName: l.medicineName,
    medicineCode: '',
    packUnitId: l.packUnitId,
    packLabel: l.packLabel,
    purchaseRate: l.purchaseRate,
    discountType: l.discountType as StockInDiscountType,
    discountValue: l.discountValue,
    gstSlab: l.gstRate as GstSlab,
    hsnCode: l.hsnCode,
    batches: l.batches.map((b) => ({
      batchNo: b.batchNo,
      mfgDate: str(b.mfgDate),
      expiryDate: b.expiryDate,
      mrp: b.mrp,
      sellingPrice: b.sellingPrice,
      barcode: str(b.barcode),
      rack: str(b.rack),
      receivedQty: b.receivedQty,
      freeQty: b.freeQty,
      rejectedQty: b.rejectedQty,
    })),
  })),
  invoiceDiscount: d.invoiceDiscount,
  additionalCharges: d.additionalCharges,
  paymentMode: (d.paymentMode as StockInPaymentMode | null) ?? null,
  amountPaid: d.amountPaid,
  paymentDate: str(d.paymentDate),
  paymentRef: str(d.paymentRef),
  dueDate: str(d.dueDate),
  status: d.status,
  summary: {
    subtotal: d.subtotal,
    lineDiscount: d.lineDiscount,
    invoiceDiscount: d.invoiceDiscount,
    taxable: d.taxable,
    gst: d.gst,
    additionalCharges: d.additionalCharges,
    invoiceTotal: d.invoiceTotal,
    amountPaid: d.amountPaid,
    balanceDue: d.balanceDue,
    paymentStatus: d.paymentStatus,
  },
});

/** Body for POST / PUT /api/stock-ins — exactly the fields the API accepts. */
const toBody = (p: SaveStockInRequest) => ({
  supplierId: p.supplierId,
  purchaseOrderId: p.purchaseOrderId,
  invoiceNo: p.invoiceNo.trim(),
  invoiceDate: p.invoiceDate,
  receivedDate: p.receivedDate,
  remarks: p.remarks,
  invoiceDiscount: p.invoiceDiscount,
  additionalCharges: p.additionalCharges,
  paymentMode: p.paymentMode,
  amountPaid: p.amountPaid,
  paymentDate: p.paymentDate,
  paymentRef: p.paymentRef,
  dueDate: p.dueDate,
  lines: p.lines.map((l) => ({
    medicineId: l.medicineId,
    packUnitId: l.packUnitId,
    purchaseRate: l.purchaseRate,
    discountType: l.discountType,
    discountValue: l.discountValue,
    hsnCode: l.hsnCode,
    batches: l.batches.map((b) => ({
      batchNo: b.batchNo.trim(),
      mfgDate: b.mfgDate,
      expiryDate: b.expiryDate,
      mrp: b.mrp,
      sellingPrice: b.sellingPrice,
      barcode: b.barcode,
      rack: b.rack,
      receivedQty: b.receivedQty,
      freeQty: b.freeQty,
      rejectedQty: b.rejectedQty,
    })),
  })),
});

/**
 * Stock-In (direct goods receipt from a supplier — BRD 4–7). Drafts never
 * change stock; posting (on the server) adds accepted packs to batch
 * inventory, writes the stock ledger and the supplier ledger, and moves a
 * linked purchase order on. A posted receipt is never edited or deleted.
 */
@Injectable({ providedIn: 'root' })
export class StockInService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);
  private readonly _items = signal<StockIn[]>([]);
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<StockInDto[]>('stock-ins');
    this._items.set(rows.map(toStockIn));
  }

  getAll(): StockIn[] {
    return this._items();
  }

  getById(id: number): StockIn | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** Receipts made against a purchase order. */
  getByPurchaseOrder(purchaseOrderId: number): StockIn[] {
    return this._items().filter((i) => i.purchaseOrderId === purchaseOrderId);
  }

  /** The GRN number is given by the server when the receipt is first saved. */
  peekGrnNumber(): string {
    return 'Assigned on save';
  }

  /** Save a draft (no stock change). Creates it, or updates the draft `id`. */
  async saveDraft(payload: SaveStockInRequest, id?: number): Promise<StockIn> {
    const body = toBody(payload);
    const dto =
      id !== undefined
        ? await this.api.put<StockInDto>(`stock-ins/${id}`, body)
        : await this.api.post<StockInDto>('stock-ins', body);
    const saved = toStockIn(dto);
    this.upsertCache(saved);
    return saved;
  }

  /**
   * Save & Stock-In — saves the receipt as a draft (create or update), then
   * posts it. Stock, ledger and supplier balance change on the server.
   */
  async post(payload: SaveStockInRequest, id?: number): Promise<StockIn> {
    const draft = await this.saveDraft(payload, id);
    return this.postDraft(draft.id);
  }

  /** Posts an already-saved draft. */
  async postDraft(id: number): Promise<StockIn> {
    const posted = toStockIn(await this.api.post<StockInDto>(`stock-ins/${id}/post`));
    this.upsertCache(posted);
    await this.sync.refresh('stockIn', 'batch', 'inventory', 'purchase', 'supplier', 'medicine');
    return posted;
  }

  /** Only drafts can be deleted (the server refuses a posted receipt). */
  async delete(id: number): Promise<void> {
    await this.api.delete(`stock-ins/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }

  private upsertCache(saved: StockIn): void {
    this._items.update((items) =>
      items.some((i) => i.id === saved.id)
        ? items.map((i) => (i.id === saved.id ? saved : i))
        : [...items, saved],
    );
  }
}
