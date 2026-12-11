import { Injectable, signal } from '@angular/core';
import {
  CreatePurchaseOrderRequest,
  GRN,
  MatchRow,
  POItem,
  PurchaseInvoice,
  PurchaseOrder,
} from '../interface/purchase.interface';

/** ASSM-PUR-01 — Purchase Officer auto-approve limit in INR. */
export const PO_AUTO_APPROVE_LIMIT = 25000;
/** ASSM-PUR-01 — Store Manager upper limit in INR (Owner above this). */
export const PO_STORE_MANAGER_LIMIT = 200000;

function lineTotalOf(item: {
  qty: number;
  rate: number;
  gstSlab: number;
}): number {
  return Math.round(item.qty * item.rate * (1 + item.gstSlab / 100) * 100) / 100;
}

function withComputed(
  po: Omit<PurchaseOrder, 'subTotal' | 'gstTotal' | 'grandTotal' | 'items'> & {
    items: Omit<POItem, 'lineTotal'>[];
  },
): PurchaseOrder {
  const items: POItem[] = po.items.map((i) => ({
    ...i,
    lineTotal: lineTotalOf(i),
  }));
  const subTotal = items.reduce((s, i) => s + i.qty * i.rate, 0);
  const gstTotal = items.reduce(
    (s, i) => s + (i.qty * i.rate * i.gstSlab) / 100,
    0,
  );
  return { ...po, items, subTotal, gstTotal, grandTotal: subTotal + gstTotal };
}

@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private readonly _orders = signal<PurchaseOrder[]>([
    withComputed({
      id: 1,
      poNumber: 'PO-2026-0001',
      supplierId: 1,
      supplierName: 'MedPlus Distributors',
      orderDate: '2026-06-18',
      expectedDate: '2026-06-24',
      status: 'Approved',
      remarks: 'Monthly analgesic and antibiotic replenishment.',
      approvedBy: 'Store Manager',
      items: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          qty: 200,
          packType: 'Strip',
          rate: 22,
          gstSlab: 12,
        },
        {
          medicineId: 2,
          medicineName: 'Mox 500',
          qty: 150,
          packType: 'Strip',
          rate: 48,
          gstSlab: 12,
        },
      ],
    }),
    withComputed({
      id: 2,
      poNumber: 'PO-2026-0002',
      supplierId: 2,
      supplierName: 'Apollo Pharmacy Supply',
      orderDate: '2026-06-28',
      expectedDate: '2026-07-05',
      status: 'Pending Approval',
      remarks: 'High-value insulin order awaiting owner approval.',
      approvedBy: '',
      items: [
        {
          medicineId: 7,
          medicineName: 'Lantus',
          qty: 300,
          packType: 'Box',
          rate: 640,
          gstSlab: 5,
        },
        {
          medicineId: 3,
          medicineName: 'Azithral 250',
          qty: 100,
          packType: 'Strip',
          rate: 82,
          gstSlab: 12,
        },
      ],
    }),
    withComputed({
      id: 3,
      poNumber: 'PO-2026-0003',
      supplierId: 4,
      supplierName: 'Cipla Wholesale Depot',
      orderDate: '2026-06-10',
      expectedDate: '2026-06-15',
      status: 'Received',
      remarks: 'Antacid and antidiabetic stock — fully received.',
      approvedBy: 'Store Manager',
      items: [
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          qty: 120,
          packType: 'Strip',
          rate: 66,
          gstSlab: 12,
        },
        {
          medicineId: 6,
          medicineName: 'Glycomet 500',
          qty: 180,
          packType: 'Strip',
          rate: 16,
          gstSlab: 5,
        },
      ],
    }),
    withComputed({
      id: 4,
      poNumber: 'PO-2026-0004',
      supplierId: 3,
      supplierName: 'Sun Distributors',
      orderDate: '2026-07-02',
      expectedDate: '2026-07-09',
      status: 'Draft',
      remarks: 'Draft OTC order pending review.',
      approvedBy: '',
      items: [
        {
          medicineId: 5,
          medicineName: 'Cetzine',
          qty: 200,
          packType: 'Strip',
          rate: 18,
          gstSlab: 5,
        },
      ],
    }),
    withComputed({
      id: 5,
      poNumber: 'PO-2026-0005',
      supplierId: 1,
      supplierName: 'MedPlus Distributors',
      orderDate: '2026-06-20',
      expectedDate: '2026-06-27',
      status: 'Partially Received',
      remarks: 'First delivery received; balance pending.',
      approvedBy: 'Store Manager',
      items: [
        {
          medicineId: 8,
          medicineName: 'Uprise D3',
          qty: 100,
          packType: 'Box',
          rate: 92,
          gstSlab: 18,
        },
        {
          medicineId: 9,
          medicineName: 'Alprax 0.5',
          qty: 60,
          packType: 'Strip',
          rate: 38,
          gstSlab: 12,
        },
      ],
    }),
    withComputed({
      id: 6,
      poNumber: 'PO-2026-0006',
      supplierId: 2,
      supplierName: 'Apollo Pharmacy Supply',
      orderDate: '2026-06-05',
      expectedDate: '2026-06-11',
      status: 'Cancelled',
      remarks: 'Cancelled — duplicate of PO-2026-0001.',
      approvedBy: '',
      items: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          qty: 50,
          packType: 'Strip',
          rate: 22,
          gstSlab: 12,
        },
      ],
    }),
  ]);
  private nextId = 7;
  private nextPoSeq = 7;

  private readonly _grns = signal<GRN[]>([
    {
      id: 1,
      grnNumber: 'GRN-2026-0501',
      poId: 3,
      poNumber: 'PO-2026-0003',
      supplierName: 'Cipla Wholesale Depot',
      receiptDate: '2026-06-14',
      items: [
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          orderedQty: 120,
          batchNo: 'PAN40-A21',
          expiryDate: '2027-08-31',
          mrp: 96,
          receivedQty: 120,
          freeQty: 10,
          gstSlab: 12,
        },
        {
          medicineId: 6,
          medicineName: 'Glycomet 500',
          orderedQty: 180,
          batchNo: 'GLY500-B14',
          expiryDate: '2027-11-30',
          mrp: 24.5,
          receivedQty: 180,
          freeQty: 12,
          gstSlab: 5,
        },
      ],
    },
  ]);
  private nextGrnId = 2;
  private nextGrnSeq = 502;

  /** Mock supplier invoices for the 3-way match screen. */
  private readonly _invoices = signal<PurchaseInvoice[]>([
    {
      id: 1,
      invoiceNumber: 'PINV-2026-0301',
      supplierInvoiceNo: 'CIPLA/26-27/1188',
      poId: 3,
      invoiceDate: '2026-06-15',
      items: [
        // Pan 40 rate billed higher than PO — deliberate mismatch.
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          qty: 120,
          rate: 70,
          gstSlab: 12,
        },
        {
          medicineId: 6,
          medicineName: 'Glycomet 500',
          qty: 180,
          rate: 16,
          gstSlab: 5,
        },
      ],
    },
  ]);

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

  /** POs that have a recorded GRN + supplier invoice (for 3-way match). */
  getMatchablePOs(): PurchaseOrder[] {
    const invoicedPoIds = new Set(this._invoices().map((i) => i.poId));
    return this._orders().filter((o) => invoicedPoIds.has(o.id));
  }

  getGrns(): GRN[] {
    return this._grns();
  }

  getGrnByPo(poId: number): GRN | undefined {
    return this._grns().find((g) => g.poId === poId);
  }

  /** Next auto-generated PO number (REQ-PUR-11). */
  peekPoNumber(): string {
    return `PO-2026-${String(this.nextPoSeq).padStart(4, '0')}`;
  }

  create(payload: CreatePurchaseOrderRequest): PurchaseOrder {
    const order = withComputed({
      ...payload,
      id: this.nextId++,
      poNumber: this.peekPoNumber(),
      items: payload.items,
    });
    this.nextPoSeq++;
    this._orders.update((orders) => [...orders, order]);
    return order;
  }

  update(id: number, payload: Partial<CreatePurchaseOrderRequest>): void {
    this._orders.update((orders) =>
      orders.map((o) => {
        if (o.id !== id) return o;
        const merged = { ...o, ...payload };
        return withComputed({ ...merged, items: merged.items });
      }),
    );
  }

  /** REQ-PUR-01 — value-band approval; sets status Approved + approver. */
  approve(id: number, approvedBy: string): void {
    this._orders.update((orders) =>
      orders.map((o) =>
        o.id === id ? { ...o, status: 'Approved', approvedBy } : o,
      ),
    );
  }

  cancel(id: number): void {
    this._orders.update((orders) =>
      orders.map((o) => (o.id === id ? { ...o, status: 'Cancelled' } : o)),
    );
  }

  /** REQ-PUR-07/09 — post a GRN, auto stock-in, update PO status. */
  receive(grn: Omit<GRN, 'id' | 'grnNumber'>): GRN {
    const posted: GRN = {
      ...grn,
      id: this.nextGrnId++,
      grnNumber: `GRN-2026-${this.nextGrnSeq++}`,
    };
    this._grns.update((list) => [...list, posted]);

    const fullyReceived = grn.items.every((i) => i.receivedQty >= i.orderedQty);
    this._orders.update((orders) =>
      orders.map((o) =>
        o.id === grn.poId
          ? { ...o, status: fullyReceived ? 'Received' : 'Partially Received' }
          : o,
      ),
    );
    return posted;
  }

  /** REQ-PUR-08 — build 3-way match rows for a PO. */
  getMatchRows(poId: number): MatchRow[] {
    const po = this.getById(poId);
    const grn = this.getGrnByPo(poId);
    const invoice = this._invoices().find((i) => i.poId === poId);
    if (!po) return [];

    return po.items.map((poItem) => {
      const grnItem = grn?.items.find(
        (g) => g.medicineId === poItem.medicineId,
      );
      const invItem = invoice?.items.find(
        (i) => i.medicineId === poItem.medicineId,
      );
      const grnQty = grnItem?.receivedQty ?? 0;
      const invoiceQty = invItem?.qty ?? 0;
      const invoiceRate = invItem?.rate ?? 0;
      const invoiceGst = invItem?.gstSlab ?? 0;
      const matched =
        poItem.qty === grnQty &&
        grnQty === invoiceQty &&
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
}
