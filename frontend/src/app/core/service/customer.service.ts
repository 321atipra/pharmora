import { Injectable, signal } from '@angular/core';
import {
  CreateCustomerRequest,
  Customer,
  CustomerPurchase,
} from '../interface/customer.interface';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly _items = signal<Customer[]>([
    {
      id: 1,
      name: 'Ramesh Iyer',
      phone: '9845012345',
      address: '12 Gandhi Road, Bengaluru, Karnataka',
      gstin: '',
      customerType: 'Registered',
      creditLimit: 0,
      outstandingBalance: 0,
      loyaltyPoints: 340,
      status: 'Active',
      inUse: true,
    },
    {
      id: 2,
      name: 'Sunita Sharma',
      phone: '9811023456',
      address: '4B Lajpat Nagar, New Delhi',
      gstin: '',
      customerType: 'Walk-in',
      creditLimit: 0,
      outstandingBalance: 0,
      loyaltyPoints: 0,
      status: 'Active',
      inUse: false,
    },
    {
      id: 3,
      name: 'Sunrise Nursing Home',
      phone: '9822034567',
      address: 'Shivaji Nagar, Pune, Maharashtra',
      gstin: '27AACCS4455G1Z2',
      customerType: 'Credit',
      creditLimit: 200000,
      outstandingBalance: 84500,
      loyaltyPoints: 1250,
      status: 'Active',
      inUse: true,
    },
    {
      id: 4,
      name: 'Anil Deshmukh',
      phone: '9890045678',
      address: '78 FC Road, Pune, Maharashtra',
      gstin: '',
      customerType: 'Registered',
      creditLimit: 0,
      outstandingBalance: 0,
      loyaltyPoints: 90,
      status: 'Active',
      inUse: true,
    },
    {
      id: 5,
      name: 'CareWell Clinic',
      phone: '9840056789',
      address: '23 Mount Road, Chennai, Tamil Nadu',
      gstin: '33AAECC6677H1Z4',
      customerType: 'Credit',
      creditLimit: 150000,
      outstandingBalance: 0,
      loyaltyPoints: 610,
      status: 'Active',
      inUse: true,
    },
    {
      id: 6,
      name: 'Priya Nair',
      phone: '9847067890',
      address: 'MG Road, Kochi, Kerala',
      gstin: '',
      customerType: 'Walk-in',
      creditLimit: 0,
      outstandingBalance: 0,
      loyaltyPoints: 0,
      status: 'Inactive',
      inUse: false,
    },
  ]);
  private nextId = 7;

  private readonly _purchases = signal<CustomerPurchase[]>([
    {
      id: 1,
      customerId: 1,
      invoiceNo: 'INV-2026-1042',
      date: '2026-06-11',
      items: 4,
      amount: 620.5,
    },
    {
      id: 2,
      customerId: 1,
      invoiceNo: 'INV-2026-1189',
      date: '2026-06-28',
      items: 2,
      amount: 245.0,
    },
    {
      id: 3,
      customerId: 3,
      invoiceNo: 'INV-2026-1051',
      date: '2026-06-13',
      items: 18,
      amount: 42600.0,
    },
    {
      id: 4,
      customerId: 3,
      invoiceNo: 'INV-2026-1205',
      date: '2026-06-30',
      items: 12,
      amount: 41900.0,
    },
    {
      id: 5,
      customerId: 4,
      invoiceNo: 'INV-2026-1120',
      date: '2026-06-22',
      items: 3,
      amount: 388.75,
    },
    {
      id: 6,
      customerId: 5,
      invoiceNo: 'INV-2026-1077',
      date: '2026-06-17',
      items: 9,
      amount: 18450.0,
    },
  ]);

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

  getPurchases(customerId: number): CustomerPurchase[] {
    return this._purchases().filter((p) => p.customerId === customerId);
  }

  create(payload: CreateCustomerRequest): void {
    this._items.update((items) => [
      ...items,
      { ...payload, id: this.nextId++ },
    ]);
  }

  update(id: number, payload: Partial<CreateCustomerRequest>): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    );
  }

  /** BR-CUST-07 — soft delete (deactivate) when history/balance exist. */
  deactivate(id: number): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, status: 'Inactive' } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
