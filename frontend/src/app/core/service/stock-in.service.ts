import { inject, Injectable, signal } from '@angular/core';
import {
  SaveStockInRequest,
  StockIn,
  StockInLine,
  StockInLineTotals,
  StockInPaymentStatus,
  StockInSummary,
} from '../interface/stock-in.interface';
import { BatchService } from './batch.service';
import { InventoryService } from './inventory.service';
import { SupplierService } from './supplier.service';
import { MedicineService } from './medicine.service';

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** BRD 5.3 — line money: chargeable packs × rate − discount, then GST. */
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

/**
 * Stock-In (direct goods receipt from a supplier — BRD 4–7). Drafts never
 * change stock; posting adds accepted packs to batch inventory, writes the
 * stock ledger and the supplier ledger. A posted receipt is never edited or
 * deleted — corrections go through a return or stock adjustment.
 */
@Injectable({ providedIn: 'root' })
export class StockInService {
  private readonly batchService = inject(BatchService);
  private readonly inventoryService = inject(InventoryService);
  private readonly supplierService = inject(SupplierService);
  private readonly medicineService = inject(MedicineService);

  private readonly _items = signal<StockIn[]>([
    this.seed({
      id: 1,
      grnNumber: 'GRN-2026-0498',
      status: 'Posted',
      supplierId: 1,
      supplierName: 'MedPlus Distributors',
      invoiceNo: 'MPD/26-27/1184',
      invoiceDate: '2026-07-02',
      receivedDate: '2026-07-03',
      store: 'Main Store',
      remarks: '',
      lines: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          medicineCode: 'MED-0001',
          packUnitId: 2,
          packLabel: 'Strip of 15 Tablets',
          purchaseRate: 22,
          discountType: 'Percent',
          discountValue: 0,
          gstSlab: 12,
          hsnCode: '30049099',
          batches: [
            {
              batchNo: 'DOLO-2406',
              mfgDate: '2024-06-01',
              expiryDate: '2027-05-31',
              mrp: 32.5,
              sellingPrice: 32.5,
              barcode: '',
              rack: 'A1-03',
              receivedQty: 100,
              freeQty: 10,
              rejectedQty: 0,
            },
          ],
        },
      ],
      invoiceDiscount: 0,
      additionalCharges: 0,
      paymentMode: 'UPI',
      amountPaid: 2414.72,
      paymentDate: '2026-07-03',
      paymentRef: 'UPI-77821',
      dueDate: '',
    }),
    this.seed({
      id: 2,
      grnNumber: 'GRN-2026-0499',
      status: 'Draft',
      supplierId: 3,
      supplierName: 'Sun Distributors',
      invoiceNo: 'SD-55120',
      invoiceDate: '2026-07-08',
      receivedDate: '2026-07-09',
      store: 'Main Store',
      remarks: 'Waiting for second carton',
      lines: [
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          medicineCode: 'MED-0004',
          packUnitId: 2,
          packLabel: 'Strip of 15 Tablets',
          purchaseRate: 118,
          discountType: 'Amount',
          discountValue: 0,
          gstSlab: 12,
          hsnCode: '30049099',
          batches: [
            {
              batchNo: 'PAN-2407',
              mfgDate: '2024-07-01',
              expiryDate: '2026-12-31',
              mrp: 155,
              sellingPrice: 155,
              barcode: '',
              rack: '',
              receivedQty: 40,
              freeQty: 0,
              rejectedQty: 2,
            },
          ],
        },
      ],
      invoiceDiscount: 0,
      additionalCharges: 0,
      paymentMode: null,
      amountPaid: 0,
      paymentDate: '',
      paymentRef: '',
      dueDate: '2026-08-08',
    }),
  ]);
  private nextId = 3;
  private nextSeq = 500;

  private seed(s: Omit<StockIn, 'summary'>): StockIn {
    return {
      ...s,
      summary: calcSummary(s.lines, s.invoiceDiscount, s.additionalCharges, s.amountPaid),
    };
  }

  getAll(): StockIn[] {
    return this._items();
  }

  getById(id: number): StockIn | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** GRN number the next new receipt will get. */
  peekGrnNumber(): string {
    return `GRN-2026-${String(this.nextSeq).padStart(4, '0')}`;
  }

  /** BRD 7.2 — warn when the supplier's invoice number was already recorded. */
  findInvoice(supplierId: number, invoiceNo: string, excludeId?: number): StockIn | undefined {
    const no = invoiceNo.trim().toLowerCase();
    return no
      ? this._items().find(
          (i) => i.id !== excludeId && i.supplierId === supplierId && i.invoiceNo.trim().toLowerCase() === no,
        )
      : undefined;
  }

  /** Save without changing stock. Returns the saved receipt. */
  saveDraft(payload: SaveStockInRequest, id?: number): StockIn {
    return this.upsert(payload, 'Draft', id);
  }

  /** Save & Stock-In — post the receipt and add stock. */
  post(payload: SaveStockInRequest, id?: number): StockIn {
    const saved = this.upsert(payload, 'Posted', id);
    for (const line of saved.lines) {
      const totals = calcLine(line);
      // cost per pack after discount, spread over chargeable packs
      const cost = totals.chargeableQty > 0 ? round2(totals.taxable / totals.chargeableQty) : 0;
      for (const b of line.batches) {
        const qty = acceptedOf(b);
        if (qty <= 0) continue;
        this.batchService.receive({
          medicineId: line.medicineId,
          medicineName: line.medicineName,
          packUnitId: line.packUnitId,
          packLabel: line.packLabel,
          batchNo: b.batchNo,
          mfgDate: b.mfgDate,
          expiryDate: b.expiryDate,
          mrp: b.mrp,
          sellingPrice: b.sellingPrice || b.mrp,
          costPrice: cost,
          qty,
          supplierName: saved.supplierName,
          grnNumber: saved.grnNumber,
          barcode: b.barcode || undefined,
          rack: b.rack || undefined,
        });
        this.inventoryService.addMovement({
          date: saved.receivedDate,
          medicineId: line.medicineId,
          medicineName: line.medicineName,
          batchNo: b.batchNo,
          movementType: 'Purchase',
          refNo: saved.grnNumber,
          inQty: qty,
          outQty: 0,
          value: round2(qty * cost),
        });
      }
      // the medicine now has stock / transactions; billing reads its latest MRP
      const medicine = this.medicineService.getById(line.medicineId);
      const isFirstPack = medicine?.packs?.[0]?.packUnitId === line.packUnitId;
      const latestMrp = line.batches.at(-1)?.mrp;
      this.medicineService.update(line.medicineId, {
        inUse: true,
        ...(isFirstPack && latestMrp ? { mrp: latestMrp } : {}),
      });
    }
    this.supplierService.recordPurchase(
      saved.supplierId,
      saved.receivedDate,
      saved.grnNumber,
      saved.summary.invoiceTotal,
      saved.summary.amountPaid,
      saved.paymentRef,
    );
    return saved;
  }

  /** Only drafts can be deleted. */
  delete(id: number): boolean {
    const item = this.getById(id);
    if (!item || item.status !== 'Draft') return false;
    this._items.update((items) => items.filter((i) => i.id !== id));
    return true;
  }

  private upsert(payload: SaveStockInRequest, status: StockIn['status'], id?: number): StockIn {
    const summary = calcSummary(
      payload.lines,
      payload.invoiceDiscount,
      payload.additionalCharges,
      payload.amountPaid,
    );
    const existing = id !== undefined ? this.getById(id) : undefined;
    if (existing) {
      if (existing.status === 'Posted') {
        throw new Error('A posted Stock-In cannot be changed.');
      }
      const updated: StockIn = { ...existing, ...payload, status, summary };
      this._items.update((items) => items.map((i) => (i.id === existing.id ? updated : i)));
      return updated;
    }
    const created: StockIn = {
      ...payload,
      id: this.nextId++,
      grnNumber: this.peekGrnNumber(),
      status,
      summary,
    };
    this.nextSeq++;
    this._items.update((items) => [...items, created]);
    return created;
  }
}
