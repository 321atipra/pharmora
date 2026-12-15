import { Injectable, inject, signal } from '@angular/core';
import {
  CreatePackUnitRequest,
  PackUnit,
} from '../interface/pack-unit.interface';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Pack size as GET /api/pack-units returns it. */
interface PackUnitDto {
  id: number;
  packType: string;
  quantity: number;
  baseUnit: string;
  name: string;
  medicineCount: number;
}

const toPackUnit = (u: PackUnitDto): PackUnit => ({
  id: u.id,
  packType: u.packType,
  quantity: u.quantity,
  baseUnit: u.baseUnit,
  medicineCount: u.medicineCount,
});

/** Exactly the fields the API accepts. */
const toBody = (p: CreatePackUnitRequest): CreatePackUnitRequest => ({
  packType: p.packType,
  quantity: p.quantity,
  baseUnit: p.baseUnit,
});

/**
 * Pack Size master from the API, cached in a signal so screens can read it
 * synchronously. Changes go to the server first; the cache is updated only
 * when the server accepts them (errors are thrown to the caller).
 */
@Injectable({ providedIn: 'root' })
export class PackUnitService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<PackUnit[]>([]);

  /** Read-only signal for lists. */
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<PackUnitDto[]>('pack-units');
    this._items.set(rows.map(toPackUnit));
  }

  getAll(): PackUnit[] {
    return this._items();
  }

  getById(id: number): PackUnit | undefined {
    return this._items().find((u) => u.id === id);
  }

  /** Same type + quantity + unit already exists (excluding one id). Quick check; the server enforces it too. */
  isTaken(unit: CreatePackUnitRequest, excludeId?: number): boolean {
    return this._items().some(
      (u) =>
        u.id !== excludeId &&
        u.packType === unit.packType &&
        u.quantity === unit.quantity &&
        u.baseUnit === unit.baseUnit,
    );
  }

  async create(payload: CreatePackUnitRequest): Promise<PackUnit> {
    const saved = toPackUnit(
      await this.api.post<PackUnitDto>('pack-units', toBody(payload)),
    );
    this._items.update((items) => [...items, saved]);
    return saved;
  }

  async update(id: number, payload: CreatePackUnitRequest): Promise<PackUnit> {
    const saved = toPackUnit(
      await this.api.put<PackUnitDto>(`pack-units/${id}`, toBody(payload)),
    );
    this._items.update((items) => items.map((u) => (u.id === id ? saved : u)));
    return saved;
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`pack-units/${id}`);
    this._items.update((items) => items.filter((u) => u.id !== id));
  }
}
