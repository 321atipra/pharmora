import { Injectable, signal } from '@angular/core';
import {
  Category,
  CreateCategoryRequest,
  GstRate,
} from '../interface/category.interface';

/** Local date as yyyy-MM-dd. */
export function toIsoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

@Injectable({ providedIn: 'root' })
export class CategoryService {
  private readonly _items = signal<Category[]>([
    // ── Top-level categories ──────────────────────────
    {
      id: 1,
      name: 'Analgesics',
      parentId: null,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 42,
    },
    {
      id: 2,
      name: 'Antibiotics',
      parentId: null,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 68,
    },
    {
      id: 3,
      name: 'Antacids',
      parentId: null,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 31,
    },
    {
      id: 4,
      name: 'Vitamins',
      parentId: null,
      defaultGstSlab: 18,
      status: 'Active',
      medicineCount: 54,
    },
    {
      id: 5,
      name: 'Antidiabetics',
      parentId: null,
      defaultGstSlab: 5,
      status: 'Active',
      medicineCount: 27,
    },
    {
      id: 6,
      name: 'Psychotropics',
      parentId: null,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 9,
    },
    {
      id: 7,
      name: 'Herbal',
      parentId: null,
      defaultGstSlab: 18,
      status: 'Inactive',
      medicineCount: 0,
    },

    // ── Sub-categories ────────────────────────────────
    {
      id: 101,
      name: 'Antipyretics',
      parentId: 1,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 18,
    },
    {
      id: 102,
      name: 'NSAIDs',
      parentId: 1,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 24,
    },
    {
      id: 103,
      name: 'Penicillins',
      parentId: 2,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 22,
    },
    {
      id: 104,
      name: 'Macrolides',
      parentId: 2,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 19,
    },
    {
      id: 105,
      name: 'Cephalosporins',
      parentId: 2,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 27,
    },
    {
      id: 106,
      name: 'Proton Pump Inhibitors',
      parentId: 3,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 20,
    },
    {
      id: 107,
      name: 'H2 Blockers',
      parentId: 3,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 11,
    },
    {
      id: 108,
      name: 'Fat Soluble',
      parentId: 4,
      defaultGstSlab: 18,
      status: 'Active',
      medicineCount: 30,
    },
    {
      id: 109,
      name: 'Water Soluble',
      parentId: 4,
      defaultGstSlab: 18,
      status: 'Active',
      medicineCount: 24,
    },
    {
      id: 110,
      name: 'Biguanides',
      parentId: 5,
      defaultGstSlab: 5,
      status: 'Active',
      medicineCount: 14,
    },
    {
      id: 111,
      name: 'Insulins',
      parentId: 5,
      defaultGstSlab: 5,
      status: 'Active',
      medicineCount: 13,
    },
    {
      id: 112,
      name: 'Benzodiazepines',
      parentId: 6,
      defaultGstSlab: 12,
      status: 'Active',
      medicineCount: 9,
    },
  ]);
  private nextId = 200;

  getAll(): Category[] {
    return this._items();
  }

  getById(id: number): Category | undefined {
    return this._items().find((i) => i.id === id);
  }

  getCategories(): Category[] {
    return this._items().filter((i) => i.parentId === null);
  }

  getChildren(parentId: number): Category[] {
    return this._items().filter((i) => i.parentId === parentId);
  }

  /** All GST rates of a sub-category, oldest first (legacy data → one open entry). */
  gstHistory(item: Category): GstRate[] {
    if (item.gstHistory?.length) {
      return [...item.gstHistory].sort((a, b) =>
        a.effectiveFrom.localeCompare(b.effectiveFrom),
      );
    }
    return item.defaultGstSlab === null
      ? []
      : [{ rate: item.defaultGstSlab, effectiveFrom: '' }];
  }

  /** The GST rate in force on a date: the latest entry that has started. */
  gstOn(item: Category, date: Date = new Date()): GstRate | null {
    const day = toIsoDate(date);
    const started = this.gstHistory(item).filter((r) => r.effectiveFrom <= day);
    return started.at(-1) ?? null;
  }

  hasChildren(id: number): boolean {
    return this._items().some((i) => i.parentId === id);
  }

  /** BR-CAT-04 — names unique within their hierarchy level (same parent). */
  isNameTaken(
    name: string,
    parentId: number | null,
    excludeId?: number,
  ): boolean {
    const target = name.trim().toLowerCase();
    return this._items().some(
      (i) =>
        i.parentId === parentId &&
        i.id !== excludeId &&
        i.name.trim().toLowerCase() === target,
    );
  }

  create(payload: CreateCategoryRequest): Category {
    const created: Category = { ...payload, id: this.nextId++, medicineCount: 0 };
    this._items.update((items) => [...items, created]);
    return created;
  }

  update(id: number, payload: Partial<CreateCategoryRequest>): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, ...payload } : i)),
    );
  }

  /** BR-CAT-03 — soft delete (deactivate) when medicines are assigned. */
  deactivate(id: number): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, status: 'Inactive' } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) =>
      items.filter((i) => i.id !== id && i.parentId !== id),
    );
  }
}
