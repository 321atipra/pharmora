import { Injectable, inject, signal } from '@angular/core';
import {
  CreateCustomerRequest,
  Customer,
  CustomerPaymentRequest,
  CustomerPurchase,
  CustomerType,
} from '../interface/customer.interface';
import { ApiService, str } from './api.service';
import type { Loadable } from './data-sync.service';

/** Customer as GET /api/customers returns it. */
interface CustomerDto {
  id: number;
  name: string;
  phone: string;
  address: string | null;
  gstin: string | null;
  customerType: string;
  creditLimit: number;
  outstandingBalance: number;
  loyaltyPoints: number;
  status: 'Active' | 'Inactive';
  inUse: boolean;
}

/** Bill as GET /api/customers/:id/purchases returns it. */
interface CustomerPurchaseDto {
  id: number;
  invoiceNo: string;
  date: string;
  items: number;
  amount: number;
  status: string;
}

const toCustomer = (d: CustomerDto): Customer => ({
  id: d.id,
  name: d.name,
  phone: d.phone,
  address: str(d.address),
  gstin: str(d.gstin),
  customerType: d.customerType as CustomerType,
  creditLimit: d.creditLimit,
  outstandingBalance: d.outstandingBalance,
  loyaltyPoints: d.loyaltyPoints,
  status: d.status,
  inUse: d.inUse,
});

const toPurchase =
  (customerId: number) =>
  (d: CustomerPurchaseDto): CustomerPurchase => ({
    id: d.id,
    customerId,
    invoiceNo: d.invoiceNo,
    date: d.date,
    items: d.items,
    amount: d.amount,
  });

/** Exactly the fields SaveCustomerDto accepts. */
const toBody = (p: CreateCustomerRequest) => ({
  name: p.name,
  phone: p.phone,
  address: p.address,
  gstin: p.gstin,
  customerType: p.customerType,
  creditLimit: p.creditLimit ?? 0,
  status: p.status,
});

/**
 * Customers from the API, cached in a signal so screens can read them
 * synchronously. Purchase history is loaded per customer on demand
 * (`loadPurchases`). Changes go to the server first; the cache is updated
 * only when the server accepts them (errors are thrown to the caller).
 */
@Injectable({ providedIn: 'root' })
export class CustomerService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<Customer[]>([]);
  readonly items = this._items.asReadonly();

  /** Bills per customer id, filled by `loadPurchases`. */
  private readonly _purchases = signal<Record<number, CustomerPurchase[]>>({});

  async load(): Promise<void> {
    const rows = await this.api.get<CustomerDto[]>('customers');
    this._items.set(rows.map(toCustomer));
    // new bills may exist; history is fetched again when opened
    this._purchases.set({});
  }

  getAll(): Customer[] {
    return this._items();
  }

  getById(id: number): Customer | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** BR-CUST-01 — phone must be unique across active customers. */
  isPhoneTaken(phone: string, excludeId?: number): boolean {
    const value = phone.trim();
    if (!value) return false;
    return this._items().some(
      (i) => i.status === 'Active' && i.phone === value && i.id !== excludeId,
    );
  }

  /** Cached purchase history; call `loadPurchases` first. */
  getPurchases(customerId: number): CustomerPurchase[] {
    return this._purchases()[customerId] ?? [];
  }

  /** Fetches the customer's bills into the cache. */
  async loadPurchases(customerId: number): Promise<CustomerPurchase[]> {
    const rows = await this.api.get<CustomerPurchaseDto[]>(
      `customers/${customerId}/purchases`,
    );
    const list = rows.map(toPurchase(customerId));
    this._purchases.update((all) => ({ ...all, [customerId]: list }));
    return list;
  }

  /** Records a payment received against the customer's dues. */
  async recordPayment(
    customerId: number,
    payload: CustomerPaymentRequest,
  ): Promise<Customer> {
    const saved = toCustomer(
      await this.api.post<CustomerDto>(`customers/${customerId}/payments`, {
        date: payload.date,
        amount: payload.amount,
        paymentMode: payload.paymentMode,
        reference: payload.reference,
      }),
    );
    this.replace(saved);
    return saved;
  }

  async create(payload: CreateCustomerRequest): Promise<Customer> {
    const saved = toCustomer(
      await this.api.post<CustomerDto>('customers', toBody(payload)),
    );
    this._items.update((items) => [...items, saved]);
    return saved;
  }

  async update(id: number, payload: CreateCustomerRequest): Promise<Customer> {
    const saved = toCustomer(
      await this.api.put<CustomerDto>(`customers/${id}`, toBody(payload)),
    );
    this.replace(saved);
    return saved;
  }

  /** BR-CUST-07 — soft delete (deactivate) when history/balance exist. */
  async deactivate(id: number): Promise<Customer> {
    const existing = this.getById(id);
    if (!existing) throw new Error('Customer not found.');
    return this.update(id, { ...existing, status: 'Inactive' });
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`customers/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }

  private replace(saved: Customer): void {
    this._items.update((items) =>
      items.map((i) => (i.id === saved.id ? saved : i)),
    );
  }
}
