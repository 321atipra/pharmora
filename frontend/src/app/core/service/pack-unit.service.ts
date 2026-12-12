import { Injectable, signal } from '@angular/core';
import {
  CreatePackUnitRequest,
  PackUnit,
} from '../interface/pack-unit.interface';

/** Pack Size master — prototype, in-memory (ARCH-05). */
@Injectable({ providedIn: 'root' })
export class PackUnitService {
  private readonly _items = signal<PackUnit[]>([
    { id: 1, packType: 'Strip', quantity: 10, baseUnit: 'Tablets' },
    { id: 2, packType: 'Strip', quantity: 15, baseUnit: 'Tablets' },
    { id: 3, packType: 'Strip', quantity: 30, baseUnit: 'Tablets' },
    { id: 4, packType: 'Strip', quantity: 10, baseUnit: 'Capsules' },
    { id: 5, packType: 'Bottle', quantity: 60, baseUnit: 'ml' },
    { id: 6, packType: 'Bottle', quantity: 100, baseUnit: 'ml' },
    { id: 7, packType: 'Bottle', quantity: 200, baseUnit: 'ml' },
    { id: 8, packType: 'Tube', quantity: 15, baseUnit: 'g' },
    { id: 9, packType: 'Tube', quantity: 30, baseUnit: 'g' },
    { id: 10, packType: 'Vial', quantity: 10, baseUnit: 'ml' },
    { id: 11, packType: 'Sachet', quantity: 1, baseUnit: 'Units' },
    // the same tablet/capsule often also comes in a bottle or a box
    { id: 12, packType: 'Bottle', quantity: 30, baseUnit: 'Tablets' },
    { id: 13, packType: 'Box', quantity: 100, baseUnit: 'Tablets' },
    { id: 14, packType: 'Bottle', quantity: 30, baseUnit: 'Capsules' },
    { id: 15, packType: 'Strip', quantity: 6, baseUnit: 'Tablets' },
    { id: 16, packType: 'Strip', quantity: 20, baseUnit: 'Tablets' },
    { id: 17, packType: 'Box', quantity: 4, baseUnit: 'Units' },
  ]);
  private nextId = 18;

  /** Read-only signal for lists. */
  readonly items = this._items.asReadonly();

  getAll(): PackUnit[] {
    return this._items();
  }

  getById(id: number): PackUnit | undefined {
    return this._items().find((u) => u.id === id);
  }

  /** Same type + quantity + unit already exists (excluding one id). */
  isTaken(unit: CreatePackUnitRequest, excludeId?: number): boolean {
    return this._items().some(
      (u) =>
        u.id !== excludeId &&
        u.packType === unit.packType &&
        u.quantity === unit.quantity &&
        u.baseUnit === unit.baseUnit,
    );
  }

  create(payload: CreatePackUnitRequest): PackUnit {
    const created: PackUnit = { ...payload, id: this.nextId++ };
    this._items.update((items) => [...items, created]);
    return created;
  }

  update(id: number, payload: CreatePackUnitRequest): void {
    this._items.update((items) =>
      items.map((u) => (u.id === id ? { ...u, ...payload } : u)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((u) => u.id !== id));
  }
}
