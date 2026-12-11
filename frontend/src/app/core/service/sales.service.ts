import { Injectable, signal } from '@angular/core';
import {
  CreateSalesInvoiceRequest,
  SaleBatch,
  SaleItem,
  SalesInvoice,
} from '../interface/sales.interface';

function lineTotalOf(item: {
  qty: number;
  mrp: number;
  discountPct: number;
  gstSlab: number;
}): number {
  const gross = item.qty * item.mrp;
  const net = gross * (1 - item.discountPct / 100);
  return Math.round(net * (1 + item.gstSlab / 100) * 100) / 100;
}

function withComputed(
  inv: Omit<
    SalesInvoice,
    'subTotal' | 'discountTotal' | 'gstTotal' | 'roundOff' | 'grandTotal'
  >,
): SalesInvoice {
  let subTotal = 0;
  let discountTotal = 0;
  let gstTotal = 0;
  inv.items.forEach((i) => {
    const gross = i.qty * i.mrp;
    const discount = gross * (i.discountPct / 100);
    const net = gross - discount;
    subTotal += gross;
    discountTotal += discount;
    gstTotal += (net * i.gstSlab) / 100;
  });
  const rawTotal = subTotal - discountTotal + gstTotal;
  const grandTotal = Math.round(rawTotal);
  const roundOff = +(grandTotal - rawTotal).toFixed(2);
  return {
    ...inv,
    subTotal: +subTotal.toFixed(2),
    discountTotal: +discountTotal.toFixed(2),
    gstTotal: +gstTotal.toFixed(2),
    roundOff,
    grandTotal,
  };
}

@Injectable({ providedIn: 'root' })
export class SalesService {
  /**
   * BR-SAL-01/02 — sellable batches per medicine.
   * The FEFO batch is the earliest-expiry, non-blocked batch with stock.
   */
  private readonly _batches: Record<number, SaleBatch[]> = {
    1: [
      {
        batchNo: 'DOLO-2405',
        expiryDate: '2026-11-30',
        availableQty: 480,
        mrp: 32.5,
        blocked: false,
      },
      {
        batchNo: 'DOLO-2312',
        expiryDate: '2027-04-30',
        availableQty: 300,
        mrp: 32.5,
        blocked: false,
      },
    ],
    2: [
      {
        batchNo: 'MOX-2403',
        expiryDate: '2026-10-31',
        availableQty: 240,
        mrp: 68,
        blocked: false,
      },
    ],
    3: [
      {
        batchNo: 'AZI-2402',
        expiryDate: '2026-12-31',
        availableQty: 160,
        mrp: 118.5,
        blocked: false,
      },
    ],
    4: [
      {
        batchNo: 'PAN40-A21',
        expiryDate: '2027-08-31',
        availableQty: 260,
        mrp: 96,
        blocked: false,
      },
    ],
    5: [
      {
        batchNo: 'CETZ-2406',
        expiryDate: '2027-02-28',
        availableQty: 520,
        mrp: 28,
        blocked: false,
      },
    ],
    6: [
      {
        batchNo: 'GLY500-B14',
        expiryDate: '2027-11-30',
        availableQty: 400,
        mrp: 24.5,
        blocked: false,
      },
    ],
    7: [
      {
        batchNo: 'LANT-2401',
        expiryDate: '2026-09-30',
        availableQty: 60,
        mrp: 852,
        blocked: false,
      },
    ],
    8: [
      {
        batchNo: 'UPD3-2405',
        expiryDate: '2027-05-31',
        availableQty: 140,
        mrp: 132,
        blocked: false,
      },
    ],
    9: [
      {
        batchNo: 'ALPX-2403',
        expiryDate: '2026-12-31',
        availableQty: 90,
        mrp: 54,
        blocked: false,
      },
    ],
    10: [
      {
        batchNo: 'ELEC-2404',
        expiryDate: '2027-03-31',
        availableQty: 600,
        mrp: 22,
        blocked: false,
      },
    ],
  };

  private readonly _invoices = signal<SalesInvoice[]>([
    withComputed({
      id: 1,
      invoiceNumber: 'INV-2026-1042',
      invoiceDate: '2026-06-11',
      customerId: 1,
      customerName: 'Ramesh Iyer',
      paymentMode: 'Cash',
      status: 'Paid',
      paidAmount: 372,
      items: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          batchNo: 'DOLO-2405',
          scheduleType: 'OTC',
          qty: 5,
          mrp: 32.5,
          discountPct: 5,
          gstSlab: 12,
          lineTotal: 0,
        },
        {
          medicineId: 5,
          medicineName: 'Cetzine',
          batchNo: 'CETZ-2406',
          scheduleType: 'OTC',
          qty: 6,
          mrp: 28,
          discountPct: 0,
          gstSlab: 5,
          lineTotal: 0,
        },
      ],
    }),
    withComputed({
      id: 2,
      invoiceNumber: 'INV-2026-1051',
      invoiceDate: '2026-06-13',
      customerId: 3,
      customerName: 'Sunrise Nursing Home',
      paymentMode: 'Credit',
      status: 'Credit',
      paidAmount: 0,
      prescriptionRef: {
        doctorName: 'Dr. A. Menon',
        prescriptionNo: 'RX-88213',
      },
      items: [
        {
          medicineId: 2,
          medicineName: 'Mox 500',
          batchNo: 'MOX-2403',
          scheduleType: 'H',
          qty: 20,
          mrp: 68,
          discountPct: 8,
          gstSlab: 12,
          lineTotal: 0,
        },
        {
          medicineId: 7,
          medicineName: 'Lantus',
          batchNo: 'LANT-2401',
          scheduleType: 'H1',
          qty: 4,
          mrp: 852,
          discountPct: 10,
          gstSlab: 5,
          lineTotal: 0,
        },
      ],
    }),
    withComputed({
      id: 3,
      invoiceNumber: 'INV-2026-1077',
      invoiceDate: '2026-06-17',
      customerId: 5,
      customerName: 'CareWell Clinic',
      paymentMode: 'UPI',
      status: 'Paid',
      paidAmount: 2100,
      items: [
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          batchNo: 'PAN40-A21',
          scheduleType: 'H',
          qty: 15,
          mrp: 96,
          discountPct: 5,
          gstSlab: 12,
          lineTotal: 0,
        },
        {
          medicineId: 6,
          medicineName: 'Glycomet 500',
          batchNo: 'GLY500-B14',
          scheduleType: 'H',
          qty: 12,
          mrp: 24.5,
          discountPct: 0,
          gstSlab: 5,
          lineTotal: 0,
        },
      ],
    }),
    withComputed({
      id: 4,
      invoiceNumber: 'INV-2026-1120',
      invoiceDate: '2026-06-22',
      customerId: 4,
      customerName: 'Anil Deshmukh',
      paymentMode: 'Card',
      status: 'Paid',
      paidAmount: 389,
      items: [
        {
          medicineId: 8,
          medicineName: 'Uprise D3',
          batchNo: 'UPD3-2405',
          scheduleType: 'OTC',
          qty: 2,
          mrp: 132,
          discountPct: 0,
          gstSlab: 18,
          lineTotal: 0,
        },
        {
          medicineId: 10,
          medicineName: 'Electral',
          batchNo: 'ELEC-2404',
          scheduleType: 'OTC',
          qty: 5,
          mrp: 22,
          discountPct: 0,
          gstSlab: 0,
          lineTotal: 0,
        },
      ],
    }),
    withComputed({
      id: 5,
      invoiceNumber: 'INV-2026-1189',
      invoiceDate: '2026-06-28',
      customerId: 1,
      customerName: 'Ramesh Iyer',
      paymentMode: 'Cash',
      status: 'Held',
      paidAmount: 0,
      items: [
        {
          medicineId: 3,
          medicineName: 'Azithral 250',
          batchNo: 'AZI-2402',
          scheduleType: 'H1',
          qty: 6,
          mrp: 118.5,
          discountPct: 0,
          gstSlab: 12,
          lineTotal: 0,
        },
      ],
    }),
    withComputed({
      id: 6,
      invoiceNumber: 'INV-2026-1205',
      invoiceDate: '2026-06-30',
      customerId: 2,
      customerName: 'Sunita Sharma',
      paymentMode: 'UPI',
      status: 'Cancelled',
      paidAmount: 0,
      items: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          batchNo: 'DOLO-2405',
          scheduleType: 'OTC',
          qty: 3,
          mrp: 32.5,
          discountPct: 0,
          gstSlab: 12,
          lineTotal: 0,
        },
      ],
    }),
  ]);
  private nextId = 7;
  private nextInvoiceSeq = 1206;

  getAll(): SalesInvoice[] {
    return this._invoices();
  }

  getById(id: number): SalesInvoice | undefined {
    return this._invoices().find((i) => i.id === id);
  }

  /** Finalized invoices eligible for a sales return (Paid or Credit). */
  getReturnableInvoices(): SalesInvoice[] {
    return this._invoices().filter(
      (i) => i.status === 'Paid' || i.status === 'Credit',
    );
  }

  /** BR-SAL-01 — FEFO batch: earliest expiry, non-blocked, in-stock. */
  getFefoBatch(medicineId: number): SaleBatch | undefined {
    const batches = (this._batches[medicineId] ?? [])
      .filter((b) => !b.blocked && b.availableQty > 0)
      .sort(
        (a, b) =>
          new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime(),
      );
    return batches[0];
  }

  /** BR-SAL-12 — next gap-free sequential invoice number. */
  peekInvoiceNumber(): string {
    return `INV-2026-${this.nextInvoiceSeq}`;
  }

  create(payload: CreateSalesInvoiceRequest): SalesInvoice {
    const invoice = withComputed({
      ...payload,
      id: this.nextId++,
      invoiceNumber: this.peekInvoiceNumber(),
    });
    this.nextInvoiceSeq++;
    this._invoices.update((list) => [...list, invoice]);
    return invoice;
  }

  /** Held bills carry line items without deducting stock (BR-SAL-08/11). */
  hold(payload: CreateSalesInvoiceRequest): SalesInvoice {
    return this.create({ ...payload, status: 'Held', paidAmount: 0 });
  }

  cancel(id: number): void {
    this._invoices.update((list) =>
      list.map((i) => (i.id === id ? { ...i, status: 'Cancelled' } : i)),
    );
  }

  lineTotal(item: {
    qty: number;
    mrp: number;
    discountPct: number;
    gstSlab: number;
  }): number {
    return lineTotalOf(item);
  }

  /** Recorded returned quantity per invoice line (mock — always 0 here). */
  returnedQty(
    _invoiceId: number,
    _medicineId: number,
    _batchNo: string,
  ): number {
    return 0;
  }
}

export type { SaleItem };
