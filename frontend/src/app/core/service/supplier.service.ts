import { Injectable, inject, signal } from '@angular/core';
import {
  CreateSupplierRequest,
  PaymentTerm,
  Supplier,
  SupplierLedgerEntry,
  SupplierPaymentRequest,
  SupplierTxnType,
} from '../interface/supplier.interface';
import { ApiService, str } from './api.service';
import type { Loadable } from './data-sync.service';

/** Supplier as GET /api/suppliers returns it. */
interface SupplierDto {
  id: number;
  name: string;
  gstin: string | null;
  drugLicenseNo: string | null;
  contactPerson: string | null;
  phone: string;
  email: string | null;
  address: string | null;
  paymentTerm: string;
  status: 'Active' | 'Inactive';
  outstandingBalance: number;
  inUse: boolean;
}

/** Ledger row as GET /api/suppliers/:id/ledger returns it. */
interface SupplierLedgerDto {
  id: number;
  date: string;
  txnType: string;
  referenceNo: string;
  debit: number;
  credit: number;
  balance: number;
}

const toSupplier = (d: SupplierDto): Supplier => ({
  id: d.id,
  name: d.name,
  gstin: str(d.gstin),
  drugLicenseNo: str(d.drugLicenseNo),
  contactPerson: str(d.contactPerson),
  phone: d.phone,
  email: str(d.email),
  address: str(d.address),
  paymentTerm: d.paymentTerm as PaymentTerm,
  outstandingBalance: d.outstandingBalance,
  status: d.status,
  inUse: d.inUse,
});

const toLedgerEntry =
  (supplierId: number) =>
  (d: SupplierLedgerDto): SupplierLedgerEntry => ({
    id: d.id,
    supplierId,
    date: d.date,
    txnType: d.txnType as SupplierTxnType,
    referenceNo: d.referenceNo,
    debit: d.debit,
    credit: d.credit,
    balance: d.balance,
  });

/** Exactly the fields SaveSupplierDto accepts. */
const toBody = (p: CreateSupplierRequest) => ({
  name: p.name,
  gstin: p.gstin,
  drugLicenseNo: p.drugLicenseNo,
  contactPerson: p.contactPerson,
  phone: p.phone,
  email: p.email,
  address: p.address,
  paymentTerm: p.paymentTerm,
  status: p.status,
});

/**
 * Suppliers from the API, cached in a signal so screens can read them
 * synchronously. Ledgers are loaded per supplier on demand (`loadLedger`).
 * Changes go to the server first; the cache is updated only when the server
 * accepts them (errors are thrown to the caller).
 */
@Injectable({ providedIn: 'root' })
export class SupplierService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<Supplier[]>([]);
  readonly items = this._items.asReadonly();

  /** Ledger rows per supplier id, filled by `loadLedger`. */
  private readonly _ledgers = signal<Record<number, SupplierLedgerEntry[]>>({});

  async load(): Promise<void> {
    const rows = await this.api.get<SupplierDto[]>('suppliers');
    this._items.set(rows.map(toSupplier));
    // balances may have moved; ledgers are fetched again when opened
    this._ledgers.set({});
  }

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

  /** Cached ledger rows; call `loadLedger` first. */
  getLedger(supplierId: number): SupplierLedgerEntry[] {
    return this._ledgers()[supplierId] ?? [];
  }

  /** Fetches the supplier's ledger into the cache. */
  async loadLedger(supplierId: number): Promise<SupplierLedgerEntry[]> {
    const rows = await this.api.get<SupplierLedgerDto[]>(
      `suppliers/${supplierId}/ledger`,
    );
    return this.setLedger(supplierId, rows);
  }

  /** Records a payment to the supplier; refreshes its ledger and balance. */
  async recordPayment(
    supplierId: number,
    payload: SupplierPaymentRequest,
  ): Promise<SupplierLedgerEntry[]> {
    const rows = await this.api.post<SupplierLedgerDto[]>(
      `suppliers/${supplierId}/payments`,
      {
        date: payload.date,
        amount: payload.amount,
        paymentMode: payload.paymentMode,
        reference: payload.reference,
      },
    );
    const ledger = this.setLedger(supplierId, rows);
    await this.reloadOne(supplierId);
    return ledger;
  }

  async create(payload: CreateSupplierRequest): Promise<Supplier> {
    const saved = toSupplier(
      await this.api.post<SupplierDto>('suppliers', toBody(payload)),
    );
    this._items.update((items) => [...items, saved]);
    return saved;
  }

  async update(id: number, payload: CreateSupplierRequest): Promise<Supplier> {
    const saved = toSupplier(
      await this.api.put<SupplierDto>(`suppliers/${id}`, toBody(payload)),
    );
    this.replace(saved);
    return saved;
  }

  /** BR-SUP-03 — soft delete (deactivate) when linked transactions exist. */
  async deactivate(id: number): Promise<Supplier> {
    const existing = this.getById(id);
    if (!existing) throw new Error('Supplier not found.');
    return this.update(id, { ...existing, status: 'Inactive' });
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`suppliers/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }

  private setLedger(
    supplierId: number,
    rows: SupplierLedgerDto[],
  ): SupplierLedgerEntry[] {
    const ledger = rows.map(toLedgerEntry(supplierId));
    this._ledgers.update((all) => ({ ...all, [supplierId]: ledger }));
    return ledger;
  }

  private async reloadOne(id: number): Promise<void> {
    this.replace(toSupplier(await this.api.get<SupplierDto>(`suppliers/${id}`)));
  }

  private replace(saved: Supplier): void {
    this._items.update((items) =>
      items.map((i) => (i.id === saved.id ? saved : i)),
    );
  }
}
