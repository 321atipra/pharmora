import { Injectable, signal } from '@angular/core';
import {
  CreatePurchaseReturnRequest,
  PurchaseReturn,
  PurchaseReturnItem,
} from '../interface/purchase-return.interface';

/** ASSM-PRET-01 — Purchase Officer auto-approve limit for returns in INR. */
export const RETURN_AUTO_APPROVE_LIMIT = 10000;

function lineTotalOf(item: {
  qty: number;
  rate: number;
  gstSlab: number;
}): number {
  return Math.round(item.qty * item.rate * (1 + item.gstSlab / 100) * 100) / 100;
}

function withComputed(
  ret: Omit<PurchaseReturn, 'total' | 'items'> & {
    items: Omit<PurchaseReturnItem, 'lineTotal'>[];
  },
): PurchaseReturn {
  const items: PurchaseReturnItem[] = ret.items.map((i) => ({
    ...i,
    lineTotal: lineTotalOf(i),
  }));
  const total = items.reduce((s, i) => s + i.lineTotal, 0);
  return { ...ret, items, total };
}

@Injectable({ providedIn: 'root' })
export class PurchaseReturnService {
  private readonly _items = signal<PurchaseReturn[]>([
    withComputed({
      id: 1,
      returnNumber: 'PR-2026-0001',
      supplierId: 1,
      supplierName: 'MedPlus Distributors',
      grnReference: 'GRN-2026-0412',
      returnDate: '2026-06-14',
      reasonCode: 'Expired',
      debitNoteNo: 'DN-2026-0001',
      status: 'Completed',
      items: [
        {
          medicineId: 1,
          medicineName: 'Dolo 650',
          batchNo: 'DOLO-X09',
          qty: 40,
          rate: 22,
          gstSlab: 12,
          reasonCode: 'Expired',
        },
      ],
    }),
    withComputed({
      id: 2,
      returnNumber: 'PR-2026-0002',
      supplierId: 4,
      supplierName: 'Cipla Wholesale Depot',
      grnReference: 'GRN-2026-0501',
      returnDate: '2026-06-30',
      reasonCode: 'Damaged',
      debitNoteNo: '',
      status: 'Pending Approval',
      items: [
        {
          medicineId: 4,
          medicineName: 'Pan 40',
          batchNo: 'PAN40-A21',
          qty: 15,
          rate: 66,
          gstSlab: 12,
          reasonCode: 'Damaged',
        },
        {
          medicineId: 6,
          medicineName: 'Glycomet 500',
          batchNo: 'GLY500-B14',
          qty: 20,
          rate: 16,
          gstSlab: 5,
          reasonCode: 'Near Expiry',
        },
      ],
    }),
    withComputed({
      id: 3,
      returnNumber: 'PR-2026-0003',
      supplierId: 2,
      supplierName: 'Apollo Pharmacy Supply',
      grnReference: 'GRN-2026-0430',
      returnDate: '2026-07-03',
      reasonCode: 'Wrong Supply',
      debitNoteNo: '',
      status: 'Draft',
      items: [
        {
          medicineId: 3,
          medicineName: 'Azithral 250',
          batchNo: 'AZI-250-C7',
          qty: 10,
          rate: 82,
          gstSlab: 12,
          reasonCode: 'Wrong Supply',
        },
      ],
    }),
    withComputed({
      id: 4,
      returnNumber: 'PR-2026-0004',
      supplierId: 1,
      supplierName: 'MedPlus Distributors',
      grnReference: 'GRN-2026-0489',
      returnDate: '2026-07-05',
      reasonCode: 'Overstock',
      debitNoteNo: 'DN-2026-0002',
      status: 'Approved',
      items: [
        {
          medicineId: 2,
          medicineName: 'Mox 500',
          batchNo: 'MOX-500-D3',
          qty: 30,
          rate: 48,
          gstSlab: 12,
          reasonCode: 'Overstock',
        },
      ],
    }),
  ]);
  private nextId = 5;
  private nextReturnSeq = 5;
  private nextDebitSeq = 3;

  getAll(): PurchaseReturn[] {
    return this._items();
  }

  getById(id: number): PurchaseReturn | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** Next auto-generated return number (REQ-PRET-09). */
  peekReturnNumber(): string {
    return `PR-2026-${String(this.nextReturnSeq).padStart(4, '0')}`;
  }

  create(payload: CreatePurchaseReturnRequest): PurchaseReturn {
    const record = withComputed({
      ...payload,
      id: this.nextId++,
      returnNumber: this.peekReturnNumber(),
      debitNoteNo: '',
      items: payload.items,
    });
    this.nextReturnSeq++;
    this._items.update((items) => [...items, record]);
    return record;
  }

  update(id: number, payload: Partial<CreatePurchaseReturnRequest>): void {
    this._items.update((items) =>
      items.map((i) => {
        if (i.id !== id) return i;
        const merged = { ...i, ...payload };
        return withComputed({ ...merged, items: merged.items });
      }),
    );
  }

  /** REQ-PRET-05 — approve: generate debit note + set status Approved. */
  approve(id: number): string {
    const debitNoteNo = `DN-2026-${String(this.nextDebitSeq++).padStart(4, '0')}`;
    this._items.update((items) =>
      items.map((i) =>
        i.id === id ? { ...i, status: 'Approved', debitNoteNo } : i,
      ),
    );
    return debitNoteNo;
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
