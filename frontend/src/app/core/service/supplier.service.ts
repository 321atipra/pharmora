import { Injectable, signal } from '@angular/core';
import {
  CreateSupplierRequest,
  Supplier,
  SupplierLedgerEntry,
} from '../interface/supplier.interface';

@Injectable({ providedIn: 'root' })
export class SupplierService {
  private readonly _items = signal<Supplier[]>([
    {
      id: 1,
      name: 'MedPlus Distributors',
      gstin: '27AABCS1234A1Z5',
      drugLicenseNo: 'MH-MUM-20B-123456',
      contactPerson: 'Rajesh Menon',
      phone: '9820011223',
      email: 'orders@medplusdist.in',
      address: 'Plot 14, MIDC Andheri, Mumbai, Maharashtra',
      paymentTerm: 'Net 30',
      outstandingBalance: 148250.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 2,
      name: 'Apollo Pharmacy Supply',
      gstin: '33AAACA5678B1Z7',
      drugLicenseNo: 'TN-CHE-20B-778812',
      contactPerson: 'Lakshmi Narayanan',
      phone: '9840055667',
      email: 'supply@apollosupply.in',
      address: '45 Anna Salai, Chennai, Tamil Nadu',
      paymentTerm: 'Net 45',
      outstandingBalance: 92600.5,
      status: 'Active',
      inUse: true,
    },
    {
      id: 3,
      name: 'Sun Distributors',
      gstin: '24AADCS9012C1Z3',
      drugLicenseNo: 'GJ-AHM-20B-445566',
      contactPerson: 'Nikhil Shah',
      phone: '9825099887',
      email: 'accounts@sundist.in',
      address: 'GIDC Vatva, Ahmedabad, Gujarat',
      paymentTerm: 'Net 15',
      outstandingBalance: 0.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 4,
      name: 'Cipla Wholesale Depot',
      gstin: '29AAKCC3344D1Z9',
      drugLicenseNo: 'KA-BLR-20B-991002',
      contactPerson: 'Anita Desai',
      phone: '9880033445',
      email: 'depot@ciplawholesale.in',
      address: 'Peenya Industrial Area, Bengaluru, Karnataka',
      paymentTerm: 'Net 60',
      outstandingBalance: 215400.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 5,
      name: 'Zydus Health Supplies',
      gstin: '27AACCZ7788E1Z1',
      drugLicenseNo: 'MH-PUN-20B-334455',
      contactPerson: 'Sameer Kulkarni',
      phone: '9822012345',
      email: 'sales@zydussupplies.in',
      address: 'Hinjewadi Phase 2, Pune, Maharashtra',
      paymentTerm: 'COD',
      outstandingBalance: 34980.0,
      status: 'Active',
      inUse: false,
    },
    {
      id: 6,
      name: 'Himalaya Vendor Mart',
      gstin: '06AAECH2233F1Z8',
      drugLicenseNo: 'HR-GGN-20B-556677',
      contactPerson: 'Pooja Verma',
      phone: '9812098765',
      email: 'vendor@himalayamart.in',
      address: 'Udyog Vihar, Gurugram, Haryana',
      paymentTerm: 'Advance',
      outstandingBalance: 0.0,
      status: 'Inactive',
      inUse: false,
    },
  ]);
  private nextId = 7;

  private readonly _ledger = signal<SupplierLedgerEntry[]>([
    {
      id: 1,
      supplierId: 1,
      date: '2026-05-04',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0412',
      debit: 0,
      credit: 96500,
      balance: 96500,
    },
    {
      id: 2,
      supplierId: 1,
      date: '2026-05-18',
      txnType: 'Payment',
      referenceNo: 'PAY-2026-0221',
      debit: 50000,
      credit: 0,
      balance: 46500,
    },
    {
      id: 3,
      supplierId: 1,
      date: '2026-06-02',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0489',
      debit: 0,
      credit: 128750,
      balance: 175250,
    },
    {
      id: 4,
      supplierId: 1,
      date: '2026-06-14',
      txnType: 'Purchase Return',
      referenceNo: 'PR-2026-0067',
      debit: 27000,
      credit: 0,
      balance: 148250,
    },

    {
      id: 5,
      supplierId: 2,
      date: '2026-05-09',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0430',
      debit: 0,
      credit: 74100,
      balance: 74100,
    },
    {
      id: 6,
      supplierId: 2,
      date: '2026-05-29',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0466',
      debit: 0,
      credit: 63500.5,
      balance: 137600.5,
    },
    {
      id: 7,
      supplierId: 2,
      date: '2026-06-10',
      txnType: 'Payment',
      referenceNo: 'PAY-2026-0244',
      debit: 45000,
      credit: 0,
      balance: 92600.5,
    },

    {
      id: 8,
      supplierId: 3,
      date: '2026-05-12',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0441',
      debit: 0,
      credit: 58200,
      balance: 58200,
    },
    {
      id: 9,
      supplierId: 3,
      date: '2026-05-27',
      txnType: 'Payment',
      referenceNo: 'PAY-2026-0231',
      debit: 58200,
      credit: 0,
      balance: 0,
    },

    {
      id: 10,
      supplierId: 4,
      date: '2026-05-06',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0418',
      debit: 0,
      credit: 142000,
      balance: 142000,
    },
    {
      id: 11,
      supplierId: 4,
      date: '2026-06-01',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0480',
      debit: 0,
      credit: 98400,
      balance: 240400,
    },
    {
      id: 12,
      supplierId: 4,
      date: '2026-06-20',
      txnType: 'Payment',
      referenceNo: 'PAY-2026-0258',
      debit: 25000,
      credit: 0,
      balance: 215400,
    },

    {
      id: 13,
      supplierId: 5,
      date: '2026-06-05',
      txnType: 'Purchase',
      referenceNo: 'GRN-2026-0491',
      debit: 0,
      credit: 34980,
      balance: 34980,
    },
  ]);

  getAll(): Supplier[] {
    return this._items();
  }

  getById(id: number): Supplier | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** BR-SUP-07 — no two Active suppliers may share a GSTIN. */
  isGstinTaken(gstin: string, excludeId?: number): boolean {
    const value = gstin.trim().toUpperCase();
    if (!value) return false;
    return this._items().some(
      (i) =>
        i.status === 'Active' &&
        i.gstin.toUpperCase() === value &&
        i.id !== excludeId,
    );
  }

  /** BR-SUP-02 — Drug License No. must be unique per supplier. */
  isDrugLicenseTaken(licenseNo: string, excludeId?: number): boolean {
    const value = licenseNo.trim().toUpperCase();
    if (!value) return false;
    return this._items().some(
      (i) => i.drugLicenseNo.toUpperCase() === value && i.id !== excludeId,
    );
  }

  getLedger(supplierId: number): SupplierLedgerEntry[] {
    return this._ledger().filter((e) => e.supplierId === supplierId);
  }

  create(payload: CreateSupplierRequest): Supplier {
    const item: Supplier = { ...payload, id: this.nextId++ };
    this._items.update((items) => [...items, item]);
    return item;
  }

  /**
   * A posted Stock-In: the invoice is credited to the supplier and any amount
   * paid now is debited; the outstanding balance moves by the difference.
   */
  recordPurchase(
    supplierId: number,
    date: string,
    grnNumber: string,
    invoiceTotal: number,
    paid: number,
    paymentRef: string,
  ): void {
    const last = this.getLedger(supplierId).at(-1)?.balance ?? 0;
    let id = Math.max(0, ...this._ledger().map((e) => e.id)) + 1;
    const rows: SupplierLedgerEntry[] = [
      {
        id: id++,
        supplierId,
        date,
        txnType: 'Purchase',
        referenceNo: grnNumber,
        debit: 0,
        credit: invoiceTotal,
        balance: last + invoiceTotal,
      },
    ];
    if (paid > 0) {
      rows.push({
        id: id++,
        supplierId,
        date,
        txnType: 'Payment',
        referenceNo: paymentRef || grnNumber,
        debit: paid,
        credit: 0,
        balance: last + invoiceTotal - paid,
      });
    }
    this._ledger.update((list) => [...list, ...rows]);
    this._items.update((items) =>
      items.map((s) =>
        s.id === supplierId
          ? { ...s, outstandingBalance: s.outstandingBalance + invoiceTotal - paid, inUse: true }
          : s,
      ),
    );
  }

  update(id: number, payload: Partial<CreateSupplierRequest>): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    );
  }

  /** BR-SUP-03 — soft delete (deactivate) when linked transactions exist. */
  deactivate(id: number): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, status: 'Inactive' } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
