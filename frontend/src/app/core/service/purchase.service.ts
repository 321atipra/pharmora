import { Injectable, inject, signal } from '@angular/core';
import {
  CreatePurchaseOrderRequest,
  GRN,
  GRNItem,
  MatchRow,
  POStatus,
  PurchaseOrder,
} from '../interface/purchase.interface';
import { StockIn } from '../interface/stock-in.interface';
import { ApiService, str } from './api.service';
import type { Loadable } from './data-sync.service';
import { StockInService } from './stock-in.service';

/** ASSM-PUR-01 — Purchase Officer auto-approve limit in INR. */
export const PO_AUTO_APPROVE_LIMIT = 25000;
/** ASSM-PUR-01 — Store Manager upper limit in INR (Owner above this). */
export const PO_STORE_MANAGER_LIMIT = 200000;

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Purchase order as GET /api/purchase-orders returns it. */
interface PurchaseOrderDto {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  orderDate: string;
  expectedDate: string | null;
  status: string;
  remarks: string | null;
  subTotal: number;
  gstTotal: number;
  grandTotal: number;
  items: {
    id: number;
    medicineId: number;
    medicineName: string;
    packUnitId: number;
    packLabel: string;
    qty: number;
    receivedQty: number;
    rate: number;
    gstRate: number;
    lineTotal: number;
  }[];
}

const toOrder = (d: PurchaseOrderDto): PurchaseOrder => ({
  id: d.id,
  poNumber: d.poNumber,
  supplierId: d.supplierId,
  supplierName: d.supplierName,
  orderDate: d.orderDate,
  expectedDate: str(d.expectedDate),
  status: d.status as POStatus,
  items: d.items.map((i) => ({
    medicineId: i.medicineId,
    medicineName: i.medicineName,
    qty: i.qty,
    receivedQty: i.receivedQty,
    packType: i.packLabel.split(' ')[0] ?? '',
    packUnitId: i.packUnitId,
    packLabel: i.packLabel,
    rate: i.rate,
    gstSlab: i.gstRate,
    lineTotal: i.lineTotal,
  })),
  subTotal: d.subTotal,
  gstTotal: d.gstTotal,
  grandTotal: d.grandTotal,
  remarks: str(d.remarks),
  approvedBy: '',
});

/**
 * Body for POST / PUT /api/purchase-orders. The API takes one line per
 * medicine + pack, so lines for the same pack (e.g. two batches) are merged:
 * packs are added up and the rate is the packs-weighted average.
 */
function toBody(p: CreatePurchaseOrderRequest) {
  const lines = new Map<string, { medicineId: number; packUnitId: number; qty: number; value: number }>();
  for (const it of p.items) {
    const packUnitId = it.packUnitId as number;
    const key = `${it.medicineId}:${packUnitId}`;
    const line = lines.get(key) ?? { medicineId: it.medicineId, packUnitId, qty: 0, value: 0 };
    line.qty += Number(it.qty) || 0;
    line.value += (Number(it.qty) || 0) * (Number(it.rate) || 0);
    lines.set(key, line);
  }
  return {
    supplierId: p.supplierId,
    orderDate: p.orderDate,
    expectedDate: p.expectedDate,
    remarks: p.remarks,
    items: [...lines.values()].map((l) => ({
      medicineId: l.medicineId,
      packUnitId: l.packUnitId,
      qty: l.qty,
      rate: l.qty > 0 ? round2(l.value / l.qty) : 0,
    })),
  };
}

/**
 * Purchase orders from the API. The server gives PO numbers, works out
 * totals and GST, and moves an order to (Partially) Received when stock-ins
 * against it are posted. Goods are received through Stock-In with the
 * order's id — there is no separate GRN or supplier-invoice store; the GRN
 * and 3-way-match views are derived from the stock-ins linked to an order.
 */
@Injectable({ providedIn: 'root' })
export class PurchaseService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly stockInService = inject(StockInService);
  private readonly _orders = signal<PurchaseOrder[]>([]);
  readonly items = this._orders.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<PurchaseOrderDto[]>('purchase-orders');
    this._orders.set(rows.map(toOrder));
  }

  getAll(): PurchaseOrder[] {
    return this._orders();
  }

  getById(id: number): PurchaseOrder | undefined {
    return this._orders().find((o) => o.id === id);
  }

  /** POs eligible for goods receipt (approved / partially received). */
  getReceivablePOs(): PurchaseOrder[] {
    return this._orders().filter(
      (o) => o.status === 'Approved' || o.status === 'Partially Received',
    );
  }

  /** POs with at least one posted stock-in (the supplier invoice) — for 3-way match. */
  getMatchablePOs(): PurchaseOrder[] {
    const ids = new Set(
      this.postedReceipts().map((s) => s.purchaseOrderId),
    );
    return this._orders().filter((o) => ids.has(o.id));
  }

  /** Goods received against a PO, merged from its posted stock-ins. */
  getGrnByPo(poId: number): GRN | undefined {
    const po = this.getById(poId);
    const receipts = this.postedReceipts(poId);
    if (!po || !receipts.length) return undefined;
    const items: GRNItem[] = [];
    for (const r of receipts) {
      for (const l of r.lines) {
        const ordered = po.items.find(
          (i) => i.medicineId === l.medicineId && i.packUnitId === l.packUnitId,
        );
        for (const b of l.batches) {
          items.push({
            medicineId: l.medicineId,
            medicineName: l.medicineName,
            packUnitId: l.packUnitId,
            rate: l.purchaseRate,
            orderedQty: ordered?.qty ?? 0,
            batchNo: b.batchNo,
            expiryDate: b.expiryDate,
            mrp: b.mrp,
            receivedQty: b.receivedQty,
            freeQty: b.freeQty,
            gstSlab: l.gstSlab,
          });
        }
      }
    }
    const last = receipts[receipts.length - 1];
    return {
      id: last.id,
      grnNumber: receipts.map((r) => r.grnNumber).join(', '),
      poId,
      poNumber: po.poNumber,
      supplierName: po.supplierName,
      receiptDate: last.receivedDate,
      items,
    };
  }

  /** The PO number is given by the server when the order is first saved. */
  peekPoNumber(): string {
    return 'Assigned on save';
  }

  /** Saves a new draft order. */
  async create(payload: CreatePurchaseOrderRequest): Promise<PurchaseOrder> {
    const saved = toOrder(await this.api.post<PurchaseOrderDto>('purchase-orders', toBody(payload)));
    this.upsertCache(saved);
    return saved;
  }

  /** Only a draft order can be changed. */
  async update(id: number, payload: CreatePurchaseOrderRequest): Promise<PurchaseOrder> {
    const saved = toOrder(await this.api.put<PurchaseOrderDto>(`purchase-orders/${id}`, toBody(payload)));
    this.upsertCache(saved);
    return saved;
  }

  /** REQ-PUR-01 — approves a draft order (the approver name is not stored by the API). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async approve(id: number, _approvedBy?: string): Promise<PurchaseOrder> {
    const saved = toOrder(await this.api.post<PurchaseOrderDto>(`purchase-orders/${id}/approve`));
    this.upsertCache(saved);
    return saved;
  }

  async cancel(id: number): Promise<PurchaseOrder> {
    const saved = toOrder(await this.api.post<PurchaseOrderDto>(`purchase-orders/${id}/cancel`));
    this.upsertCache(saved);
    return saved;
  }

  /** Only a draft order with no stock-in can be deleted. */
  async delete(id: number): Promise<void> {
    await this.api.delete(`purchase-orders/${id}`);
    this._orders.update((orders) => orders.filter((o) => o.id !== id));
  }

  /**
   * REQ-PUR-07/09 — receive goods against a PO: saves and posts a stock-in
   * linked to the order (stock, ledgers and the PO status change on the
   * server). The GRN screen has no supplier invoice number, so the receipt
   * is filed as "<PO number>-R<n>".
   */
  async receive(grn: Omit<GRN, 'id' | 'grnNumber'>): Promise<GRN> {
    const po = this.getById(grn.poId);
    if (!po) throw new Error('Purchase order not found.');
    const seq = this.stockInService.getByPurchaseOrder(po.id).length + 1;
    const items = grn.items.filter((i) => (Number(i.receivedQty) || 0) + (Number(i.freeQty) || 0) > 0);
    const posted = await this.stockInService.post({
      supplierId: po.supplierId,
      supplierName: po.supplierName,
      purchaseOrderId: po.id,
      invoiceNo: `${po.poNumber}-R${seq}`,
      invoiceDate: grn.receiptDate,
      receivedDate: grn.receiptDate,
      store: 'Main Store',
      remarks: '',
      lines: items.map((i) => {
        const ordered = po.items.find(
          (p) => p.medicineId === i.medicineId && (i.packUnitId === undefined || p.packUnitId === i.packUnitId),
        );
        return {
          medicineId: i.medicineId,
          medicineName: i.medicineName,
          medicineCode: '',
          packUnitId: (i.packUnitId ?? ordered?.packUnitId) as number,
          packLabel: ordered?.packLabel ?? '',
          purchaseRate: i.rate ?? ordered?.rate ?? 0,
          discountType: 'Percent',
          discountValue: 0,
          gstSlab: i.gstSlab as StockIn['lines'][number]['gstSlab'],
          hsnCode: '',
          batches: [
            {
              batchNo: i.batchNo,
              mfgDate: '',
              expiryDate: i.expiryDate,
              mrp: i.mrp,
              sellingPrice: i.mrp,
              barcode: '',
              rack: '',
              receivedQty: Number(i.receivedQty) || 0,
              freeQty: Number(i.freeQty) || 0,
              rejectedQty: 0,
            },
          ],
        };
      }),
      invoiceDiscount: 0,
      additionalCharges: 0,
      paymentMode: null,
      amountPaid: 0,
      paymentDate: '',
      paymentRef: '',
      dueDate: '',
    });
    // posting already reloads purchase / batch / ledger caches
    return { ...grn, id: posted.id, grnNumber: posted.grnNumber };
  }

  /**
   * REQ-PUR-08 — 3-way match rows for a PO: ordered (PO), received into
   * stock (accepted packs) and billed (packs + rate + GST on the supplier
   * invoice entered with the stock-in).
   */
  getMatchRows(poId: number): MatchRow[] {
    const po = this.getById(poId);
    if (!po) return [];
    const receipts = this.postedReceipts(poId);
    return po.items.map((poItem) => {
      const lines = receipts.flatMap((r) =>
        r.lines.filter(
          (l) => l.medicineId === poItem.medicineId && l.packUnitId === poItem.packUnitId,
        ),
      );
      const batches = lines.flatMap((l) => l.batches);
      const grnQty = batches.reduce(
        (s, b) => s + b.receivedQty + b.freeQty - b.rejectedQty,
        0,
      );
      const invoiceQty = batches.reduce((s, b) => s + b.receivedQty, 0);
      const last = lines[lines.length - 1];
      const invoiceRate = last?.purchaseRate ?? 0;
      const invoiceGst = last?.gstSlab ?? 0;
      const matched =
        poItem.qty === invoiceQty &&
        grnQty >= invoiceQty &&
        poItem.rate === invoiceRate &&
        poItem.gstSlab === invoiceGst;
      return {
        medicineName: poItem.medicineName,
        poQty: poItem.qty,
        grnQty,
        invoiceQty,
        poRate: poItem.rate,
        invoiceRate,
        poGst: poItem.gstSlab,
        invoiceGst,
        matched,
      };
    });
  }

  private postedReceipts(poId?: number): StockIn[] {
    return this.stockInService
      .getAll()
      .filter(
        (s) =>
          s.status === 'Posted' &&
          s.purchaseOrderId !== undefined &&
          (poId === undefined || s.purchaseOrderId === poId),
      );
  }

  private upsertCache(saved: PurchaseOrder): void {
    this._orders.update((orders) =>
      orders.some((o) => o.id === saved.id)
        ? orders.map((o) => (o.id === saved.id ? saved : o))
        : [saved, ...orders],
    );
  }
}
