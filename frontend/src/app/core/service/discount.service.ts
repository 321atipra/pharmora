import { Injectable, signal } from '@angular/core';
import {
  CreateDiscountRequest,
  DiscountRule,
  RoleDiscountCap,
} from '../interface/discount.interface';

@Injectable({ providedIn: 'root' })
export class DiscountService {
  private readonly _items = signal<DiscountRule[]>([
    {
      id: 1,
      ruleName: 'Senior Citizen 5%',
      discountType: 'Percentage',
      scope: 'Customer',
      targetRef: 'Senior Citizen',
      discountValue: 5,
      maxDiscountPct: 5,
      minBillAmount: 0,
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
      dpcoControlled: false,
      status: 'Active',
      inUse: true,
    },
    {
      id: 2,
      ruleName: 'Generic Medicine 10%',
      discountType: 'Percentage',
      scope: 'Category',
      targetRef: 'Generics',
      discountValue: 10,
      maxDiscountPct: 10,
      minBillAmount: 0,
      validFrom: '2026-03-01',
      validTo: '2026-09-30',
      dpcoControlled: false,
      status: 'Active',
      inUse: true,
    },
    {
      id: 3,
      ruleName: 'Festive Bill Discount',
      discountType: 'Percentage',
      scope: 'Bill',
      targetRef: 'All',
      discountValue: 7,
      maxDiscountPct: 7,
      minBillAmount: 2000,
      validFrom: '2026-10-15',
      validTo: '2026-11-15',
      dpcoControlled: false,
      status: 'Scheduled',
      inUse: false,
    },
    {
      id: 4,
      ruleName: 'Vitamin Combo Flat ₹50',
      discountType: 'Flat',
      scope: 'Category',
      targetRef: 'Vitamins',
      discountValue: 50,
      maxDiscountPct: 20,
      minBillAmount: 500,
      validFrom: '2026-05-01',
      validTo: '2026-08-31',
      dpcoControlled: false,
      status: 'Active',
      inUse: false,
    },
    {
      id: 5,
      ruleName: 'ORS Buy 3 Get 1',
      discountType: 'BuyXGetY',
      scope: 'Item',
      targetRef: 'ORS Sachet (Electral)',
      discountValue: 1,
      maxDiscountPct: 25,
      minBillAmount: 0,
      validFrom: '2026-04-01',
      validTo: '2026-06-30',
      dpcoControlled: false,
      status: 'Expired',
      inUse: true,
    },
    {
      id: 6,
      ruleName: 'Insulin DPCO Ceiling 3%',
      discountType: 'Percentage',
      scope: 'Item',
      targetRef: 'Insulin Glargine (Lantus)',
      discountValue: 3,
      maxDiscountPct: 3,
      minBillAmount: 0,
      validFrom: '2026-02-01',
      validTo: '2026-12-31',
      dpcoControlled: true,
      status: 'Active',
      inUse: false,
    },
    {
      id: 7,
      ruleName: 'Loyalty Member 8%',
      discountType: 'Percentage',
      scope: 'Customer',
      targetRef: 'Loyalty Member',
      discountValue: 8,
      maxDiscountPct: 8,
      minBillAmount: 1000,
      validFrom: '2025-01-01',
      validTo: '2025-12-31',
      dpcoControlled: false,
      status: 'Inactive',
      inUse: false,
    },
  ]);
  private nextId = 8;

  /** Global per-role discount ceilings (BR-DISC-04) — maintained in User & Role Management. */
  private readonly _roleCaps = signal<RoleDiscountCap[]>([
    {
      role: 'Cashier / Billing Operator',
      maxDiscountPct: 5,
      maxDiscountAmount: 200,
      requiresApprovalAbove: true,
    },
    {
      role: 'Pharmacist',
      maxDiscountPct: 8,
      maxDiscountAmount: 500,
      requiresApprovalAbove: true,
    },
    {
      role: 'Store Manager',
      maxDiscountPct: 15,
      maxDiscountAmount: 2000,
      requiresApprovalAbove: true,
    },
    {
      role: 'Owner / Proprietor',
      maxDiscountPct: 100,
      maxDiscountAmount: 0,
      requiresApprovalAbove: false,
    },
  ]);

  getAll(): DiscountRule[] {
    return this._items();
  }

  getById(id: number): DiscountRule | undefined {
    return this._items().find((i) => i.id === id);
  }

  getRoleCaps(): RoleDiscountCap[] {
    return this._roleCaps();
  }

  create(payload: CreateDiscountRequest): void {
    this._items.update((items) => [
      ...items,
      { ...payload, id: this.nextId++ },
    ]);
  }

  update(id: number, payload: Partial<CreateDiscountRequest>): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    );
  }

  /** BR-DISC-09 — inactivate a scheme so it is no longer selectable at POS. */
  deactivate(id: number): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, status: 'Inactive' } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
