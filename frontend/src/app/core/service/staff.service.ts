import { Injectable, signal } from '@angular/core';
import { CreateStaffRequest, Staff } from '../interface/staff.interface';

@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly _items = signal<Staff[]>([
    {
      id: 1,
      name: 'Rajesh Menon',
      employeeId: 'EMP-001',
      role: 'Admin',
      phone: '9845011223',
      email: 'rajesh.menon@pharmora.in',
      joiningDate: '2019-04-15',
      salary: 85000,
      status: 'Active',
      inUse: true,
    },
    {
      id: 2,
      name: 'Kavya Nair',
      employeeId: 'EMP-002',
      role: 'Manager',
      phone: '9812234455',
      email: 'kavya.nair@pharmora.in',
      joiningDate: '2020-07-01',
      salary: 62000,
      status: 'Active',
      inUse: true,
    },
    {
      id: 3,
      name: 'Suresh Iyer',
      employeeId: 'EMP-003',
      role: 'Pharmacist',
      phone: '9823345566',
      email: 'suresh.iyer@pharmora.in',
      joiningDate: '2021-01-20',
      salary: 48000,
      status: 'Active',
      inUse: true,
    },
    {
      id: 4,
      name: 'Anjali Deshpande',
      employeeId: 'EMP-004',
      role: 'Pharmacist',
      phone: '9890456677',
      email: 'anjali.deshpande@pharmora.in',
      joiningDate: '2022-03-10',
      salary: 45000,
      status: 'Active',
      inUse: false,
    },
    {
      id: 5,
      name: 'Vikram Singh',
      employeeId: 'EMP-005',
      role: 'Cashier',
      phone: '9840567788',
      email: 'vikram.singh@pharmora.in',
      joiningDate: '2022-09-05',
      salary: 32000,
      status: 'Active',
      inUse: true,
    },
    {
      id: 6,
      name: 'Pooja Reddy',
      employeeId: 'EMP-006',
      role: 'Cashier',
      phone: '9847678899',
      email: 'pooja.reddy@pharmora.in',
      joiningDate: '2023-02-18',
      salary: 30000,
      status: 'Inactive',
      inUse: false,
    },
    {
      id: 7,
      name: 'Mohammed Faiz',
      employeeId: 'EMP-007',
      role: 'Store Keeper',
      phone: '9822789900',
      email: 'mohammed.faiz@pharmora.in',
      joiningDate: '2021-11-12',
      salary: 34000,
      status: 'Active',
      inUse: true,
    },
    {
      id: 8,
      name: 'Neha Kulkarni',
      employeeId: 'EMP-008',
      role: 'Store Keeper',
      phone: '9811890011',
      email: 'neha.kulkarni@pharmora.in',
      joiningDate: '2023-06-25',
      salary: 31000,
      status: 'Active',
      inUse: false,
    },
  ]);
  private nextId = 9;

  getAll(): Staff[] {
    return this._items();
  }

  getById(id: number): Staff | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** Employee ID must be unique across staff records. */
  isEmployeeIdTaken(employeeId: string, excludeId?: number): boolean {
    const value = employeeId.trim().toLowerCase();
    if (!value) return false;
    return this._items().some(
      (i) => i.employeeId.trim().toLowerCase() === value && i.id !== excludeId,
    );
  }

  create(payload: CreateStaffRequest): void {
    this._items.update((items) => [
      ...items,
      { ...payload, id: this.nextId++, inUse: false },
    ]);
  }

  update(id: number, payload: Partial<CreateStaffRequest>): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
