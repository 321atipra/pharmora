import { Injectable, inject, signal } from '@angular/core';
import {
  LookupType,
  LookupTypeInfo,
  LookupView,
  SaveLookupRequest,
} from '../interface/lookup.interface';
import { SelectOption } from '../interface/select-option.interface';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Order rows like the server does: type, then sortOrder, then value. */
const byOrder = (a: LookupView, b: LookupView): number =>
  a.type.localeCompare(b.type) ||
  a.sortOrder - b.sortOrder ||
  a.value.localeCompare(b.value);

/**
 * Lookup master (dropdown values) from the API, cached in signals so screens
 * can build their option lists synchronously. Changes go to the server first;
 * the cache is updated only when the server accepts them (errors are thrown
 * to the caller).
 */
@Injectable({ providedIn: 'root' })
export class LookupService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<LookupView[]>([]);
  private readonly _types = signal<LookupTypeInfo[]>([]);

  /** Every value of every type, active and inactive. */
  readonly items = this._items.asReadonly();
  /** The lookup types with their display labels and rules. */
  readonly types = this._types.asReadonly();

  async load(): Promise<void> {
    const [rows, types] = await Promise.all([
      this.api.get<LookupView[]>('lookups'),
      this.api.get<LookupTypeInfo[]>('lookups/types'),
    ]);
    this._items.set([...rows].sort(byOrder));
    this._types.set(types);
  }

  getById(id: number): LookupView | undefined {
    return this._items().find((i) => i.id === id);
  }

  typeInfo(type: LookupType): LookupTypeInfo | undefined {
    return this._types().find((t) => t.type === type);
  }

  /** The value exists for this type (active or not). */
  has(type: LookupType, value: string | null | undefined): boolean {
    return !!value && this._items().some((i) => i.type === type && i.value === value);
  }

  /** Active values of one type, in display order. */
  values(type: LookupType): string[] {
    return this._items()
      .filter((i) => i.type === type && i.status === 'Active')
      .map((i) => i.value);
  }

  /** Active values of one type as dropdown options (label = value). */
  options(type: LookupType): SelectOption[] {
    return this.values(type).map((v) => ({ label: v, value: v }));
  }

  /**
   * Every value of one type (inactive ones too) as options — for list filter
   * bars, where older records may still carry a deactivated value.
   */
  filterOptions(type: LookupType): SelectOption[] {
    return this._items()
      .filter((i) => i.type === type)
      .map((i) => ({ label: i.value, value: i.value }));
  }

  /**
   * Options for a form dropdown that must also show the record's current
   * value, even when that value has since been deactivated.
   */
  optionsWith(
    type: LookupType,
    ...current: (string | null | undefined)[]
  ): SelectOption[] {
    const options = this.options(type);
    for (const value of current) {
      if (value && !options.some((o) => o.value === value)) {
        options.push({ label: value, value });
      }
    }
    return options;
  }

  /**
   * Active GST slabs as numeric options labelled "12%", plus any rates the
   * record already uses (kept visible even if since deactivated).
   */
  gstOptions(...current: (number | string | null | undefined)[]): SelectOption<number>[] {
    const rates = this.values('GST_SLAB').map(Number);
    for (const value of current) {
      const n = value === null || value === undefined || value === '' ? NaN : Number(value);
      if (!Number.isNaN(n) && !rates.includes(n)) rates.push(n);
    }
    return rates
      .filter((n) => !Number.isNaN(n))
      .map((n) => ({ label: `${n}%`, value: n }));
  }

  /** Quick check for the form (case-insensitive); the server enforces it too. */
  isTaken(type: LookupType, value: string, excludeId?: number): boolean {
    const v = value.trim().toLowerCase();
    if (!v) return false;
    return this._items().some(
      (i) => i.type === type && i.id !== excludeId && i.value.toLowerCase() === v,
    );
  }

  async create(payload: SaveLookupRequest): Promise<LookupView> {
    const saved = await this.api.post<LookupView>('lookups', payload);
    this._items.update((items) => [...items, saved].sort(byOrder));
    return saved;
  }

  async update(id: number, payload: Omit<SaveLookupRequest, 'type'>): Promise<LookupView> {
    const saved = await this.api.put<LookupView>(`lookups/${id}`, payload);
    this._items.update((items) => items.map((i) => (i.id === id ? saved : i)).sort(byOrder));
    return saved;
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`lookups/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
