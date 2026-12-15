import { Injectable, inject, signal } from '@angular/core';
import {
  Category,
  CreateCategoryRequest,
  GstRate,
  UpdateCategoryRequest,
} from '../interface/category.interface';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Local date as yyyy-MM-dd. */
export function toIsoDate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Category / sub-category as GET /api/categories returns it. */
interface CategoryDto {
  id: number;
  name: string;
  parentId: number | null;
  code: string | null;
  description: string | null;
  status: 'Active' | 'Inactive';
  defaultGstSlab: number | null;
  gstHistory: GstRate[];
  medicineCount: number;
}

const toCategory = (c: CategoryDto): Category => ({
  id: c.id,
  name: c.name,
  parentId: c.parentId,
  defaultGstSlab: c.defaultGstSlab,
  gstHistory: c.gstHistory,
  code: c.code ?? undefined,
  description: c.description ?? undefined,
  status: c.status,
  medicineCount: c.medicineCount,
});

/** Exactly the fields PUT accepts. */
const toUpdateBody = (p: UpdateCategoryRequest): UpdateCategoryRequest => ({
  name: p.name,
  code: p.code,
  description: p.description,
  status: p.status,
});

/**
 * Categories and sub-categories from the API (one flat list; sub-categories
 * carry parentId), cached in a signal so screens can read them synchronously.
 * Changes go to the server first; the cache is updated only when the server
 * accepts them (errors are thrown to the caller).
 *
 * Medicines show their category / sub-category names and take GST from the
 * sub-category: callers that rename or re-rate should refresh the medicine
 * cache afterwards (DataSyncService.refresh('medicine')).
 */
@Injectable({ providedIn: 'root' })
export class CategoryService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<Category[]>([]);

  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<CategoryDto[]>('categories');
    this._items.set(rows.map(toCategory));
  }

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

  /** All GST rates of a sub-category, oldest first. */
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

  /** BR-CAT-04 — names unique within their hierarchy level (same parent). Quick check; the server enforces it too. */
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

  async create(payload: CreateCategoryRequest): Promise<Category> {
    const body: CreateCategoryRequest = {
      ...toUpdateBody(payload),
      parentId: payload.parentId,
      gstRate: payload.gstRate,
      gstEffectiveFrom: payload.gstEffectiveFrom,
    };
    const saved = toCategory(await this.api.post<CategoryDto>('categories', body));
    this._items.update((items) => [...items, saved]);
    return saved;
  }

  async update(id: number, payload: UpdateCategoryRequest): Promise<Category> {
    const saved = toCategory(
      await this.api.put<CategoryDto>(`categories/${id}`, toUpdateBody(payload)),
    );
    this.replace(saved);
    return this.getById(id) ?? saved;
  }

  /**
   * Adds a GST rate to a sub-category, starting on `effectiveFrom`
   * (yyyy-MM-dd). Earlier rates stay in history.
   */
  async addGstRate(id: number, rate: GstRate): Promise<Category> {
    const saved = toCategory(
      await this.api.post<CategoryDto>(`categories/${id}/gst-rates`, {
        rate: rate.rate,
        effectiveFrom: rate.effectiveFrom,
      }),
    );
    this.replace(saved);
    return this.getById(id) ?? saved;
  }

  /** BR-CAT-03 — soft delete (deactivate) when medicines are assigned. */
  async deactivate(id: number): Promise<Category> {
    const current = this.getById(id);
    if (!current) throw new Error('Category not found.');
    return this.update(id, {
      name: current.name,
      code: current.code,
      description: current.description,
      status: 'Inactive',
    });
  }

  /** The server refuses while the category has sub-categories or medicines. */
  async delete(id: number): Promise<void> {
    await this.api.delete(`categories/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
  }

  /**
   * Puts a saved row in the cache. A top-level category's medicine count is
   * the total of its sub-categories, which only the list call works out, so
   * the cached count is kept.
   */
  private replace(saved: Category): void {
    this._items.update((items) =>
      items.map((i) =>
        i.id !== saved.id
          ? i
          : saved.parentId === null
            ? { ...saved, medicineCount: i.medicineCount }
            : saved,
      ),
    );
  }
}
