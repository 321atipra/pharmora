import { Injectable, signal } from '@angular/core';
import {
  CreateSalesReturnRequest,
  SalesReturn,
} from '../interface/sales-return.interface';

/** ASSM-SRET — high-value returns above this INR limit need Store Manager approval. */
export const RETURN_APPROVAL_LIMIT = 5000;

@Injectable({ providedIn: 'root' })
export class SalesReturnService {
  private readonly _returns = signal<SalesReturn[]>([
    {
      id: 1,
      returnNumber: 'SR-2026-0001',
      invoiceId: 1,
      invoiceNo: 'INV-2026-1042',
      customerName: 'Ramesh Iyer',
      returnDate: '2026-06-12',
      reasonCode: 'Damaged',
      refundMode: 'Cash',
      creditNoteNo: 'CN-2026-0001',
      refundAmount: 68.32,
      gstReversal: 7.32,
      restock: false,
      status: 'Completed',
      items: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          batchNo: 'DOLO-2405',
          soldQty: 5,
          returnQty: 2,
          mrp: 32.5,
          discountPct: 5,
          gstSlab: 12,
          restock: false,
          refundAmount: 68.32,
          gstReversal: 7.32,
        },
      ],
    },
    {
      id: 2,
      returnNumber: 'SR-2026-0002',
      invoiceId: 3,
      invoiceNo: 'INV-2026-1077',
      customerName: 'CareWell Clinic',
      returnDate: '2026-06-18',
      reasonCode: 'Wrong Item',
      refundMode: 'Credit Note',
      creditNoteNo: 'CN-2026-0002',
      refundAmount: 306.18,
      gstReversal: 32.81,
      restock: true,
      status: 'Approved',
      items: [
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          batchNo: 'PAN40-A21',
          soldQty: 15,
          returnQty: 3,
          mrp: 96,
          discountPct: 5,
          gstSlab: 12,
          restock: true,
          refundAmount: 306.18,
          gstReversal: 32.81,
        },
      ],
    },
    {
      id: 3,
      returnNumber: 'SR-2026-0003',
      invoiceId: 2,
      invoiceNo: 'INV-2026-1051',
      customerName: 'Sunrise Nursing Home',
      returnDate: '2026-06-20',
      reasonCode: 'Adverse Reaction',
      refundMode: 'Credit Note',
      creditNoteNo: '',
      refundAmount: 3067.2,
      gstReversal: 146.06,
      restock: false,
      status: 'Pending Approval',
      items: [
        {
          medicineId: 7,
          medicineName: 'Lantus',
          batchNo: 'LANT-2401',
          soldQty: 4,
          returnQty: 4,
          mrp: 852,
          discountPct: 10,
          gstSlab: 5,
          restock: false,
          refundAmount: 3067.2,
          gstReversal: 146.06,
        },
      ],
    },
  ]);
  private nextId = 4;
  private nextReturnSeq = 4;
  private nextCreditNoteSeq = 3;

  getAll(): SalesReturn[] {
    return this._returns();
  }

  getById(id: number): SalesReturn | undefined {
    return this._returns().find((r) => r.id === id);
  }

  private peekReturnNumber(): string {
    return `SR-2026-${String(this.nextReturnSeq).padStart(4, '0')}`;
  }

  private peekCreditNoteNumber(): string {
    return `CN-2026-${String(this.nextCreditNoteSeq).padStart(4, '0')}`;
  }

  create(payload: CreateSalesReturnRequest): SalesReturn {
    const record: SalesReturn = {
      ...payload,
      id: this.nextId++,
      returnNumber: this.peekReturnNumber(),
      creditNoteNo: '',
    };
    this.nextReturnSeq++;
    this._returns.update((list) => [...list, record]);
    return record;
  }

  update(id: number, payload: Partial<CreateSalesReturnRequest>): void {
    this._returns.update((list) =>
      list.map((r) => (r.id === id ? { ...r, ...payload } : r)),
    );
  }

  /**
   * BR-SRET-07 — approve a return; generate a credit note and mark Approved.
   * Returns the generated credit-note number.
   */
  approve(id: number): string {
    const creditNoteNo = this.peekCreditNoteNumber();
    this.nextCreditNoteSeq++;
    this._returns.update((list) =>
      list.map((r) =>
        r.id === id ? { ...r, status: 'Approved', creditNoteNo } : r,
      ),
    );
    return creditNoteNo;
  }

  reject(id: number): void {
    this._returns.update((list) =>
      list.map((r) => (r.id === id ? { ...r, status: 'Rejected' } : r)),
    );
  }

  delete(id: number): void {
    this._returns.update((list) => list.filter((r) => r.id !== id));
  }
}
