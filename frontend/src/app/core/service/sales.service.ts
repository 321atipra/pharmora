import { inject, Injectable, signal } from '@angular/core';
import { BatchService, daysToExpiry } from './batch.service';
import { InventoryService } from './inventory.service';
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
  private readonly batchService = inject(BatchService);
  private readonly inventoryService = inject(InventoryService);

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

  /**
   * BR-SAL-01 / BRD 7.1 — sellable batches from Batch Inventory, earliest
   * expiry first (FEFO). Expired, blocked and empty batches are never offered.
   * packUnitId limits the list to one pack size.
   */
  getSellableBatches(medicineId: number, packUnitId?: number): SaleBatch[] {
    return this.batchService
      .getByMedicine(medicineId)
      .filter(
        (b) =>
          (b.status === 'Active' || b.status === 'Near Expiry') &&
          b.qtyOnHand > 0 &&
          daysToExpiry(b.expiryDate) >= 0 &&
          (packUnitId === undefined || b.packUnitId === packUnitId),
      )
      .map((b) => ({
        batchId: b.id,
        batchNo: b.batchNo,
        expiryDate: b.expiryDate,
        availableQty: b.qtyOnHand,
        mrp: b.mrp,
        sellingPrice: b.sellingPrice ?? b.mrp,
        packUnitId: b.packUnitId,
        packLabel: b.packLabel,
        blocked: false,
      }));
  }

  /** BR-SAL-01 — FEFO batch: earliest expiry, sellable, in stock. */
  getFefoBatch(medicineId: number, packUnitId?: number): SaleBatch | undefined {
    return this.getSellableBatches(medicineId, packUnitId)[0];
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
    // a finalised bill takes the sold packs off their batches (held bills do not)
    if (invoice.status === 'Paid' || invoice.status === 'Credit') {
      for (const item of invoice.items) {
        if (item.batchId === undefined) continue;
        this.batchService.issue(item.batchId, item.qty);
        this.inventoryService.addMovement({
          date: invoice.invoiceDate,
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          batchNo: item.batchNo,
          movementType: 'Sale',
          refNo: invoice.invoiceNumber,
          inQty: 0,
          outQty: item.qty,
          value: Math.round(item.qty * (this.batchService.getById(item.batchId)?.costPrice ?? 0) * 100) / 100,
        });
      }
    }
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
