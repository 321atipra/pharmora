import { Injectable, inject, signal } from '@angular/core';
import {
  Composition,
  SaveCompositionRequest,
} from '../interface/composition.interface';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Generic name as GET /api/compositions returns it. */
interface CompositionDto {
  id: number;
  name: string;
  usedFor: string | null;
  status: 'Active' | 'Inactive';
  medicineCount: number;
}

const toComposition = (c: CompositionDto): Composition => ({
  id: c.id,
  name: c.name,
  usedFor: c.usedFor ?? undefined,
  status: c.status,
  medicineCount: c.medicineCount,
});

/** Exactly the fields the API accepts (an empty usedFor is dropped and clears it). */
const toBody = (p: SaveCompositionRequest): SaveCompositionRequest => ({
  name: p.name,
  usedFor: p.usedFor,
  status: p.status,
});

/**
 * Generic name / composition master from the API, cached in a signal so
 * screens can read it synchronously. Changes go to the server first; the
 * cache is updated only when the server accepts them.
 */
@Injectable({ providedIn: 'root' })
export class CompositionService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<Composition[]>([]);

  /** Read-only signal for lists. */
  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<CompositionDto[]>('compositions');
    this._items.set(rows.map(toComposition));
  }

  getAll(): Composition[] {
    return this._items();
  }

  getById(id: number): Composition | undefined {
    return this._items().find((c) => c.id === id);
  }

  /** Generic name by its name (case-insensitive). */
  findByName(name: string): Composition | undefined {
    const key = name.trim().toLowerCase();
    return this._items().find((c) => c.name.trim().toLowerCase() === key);
  }

  /** Names offered in the medicine Composition picker. */
  activeNames(): string[] {
    return this._items()
      .filter((c) => c.status === 'Active')
      .map((c) => c.name);
  }

  /** Same name (case-insensitive) already exists, excluding one id. Quick check; the server enforces it too. */
  isNameTaken(name: string, excludeId?: number): boolean {
    const key = name.trim().toLowerCase();
    return this._items().some(
      (c) => c.id !== excludeId && c.name.trim().toLowerCase() === key,
    );
  }

  async create(payload: SaveCompositionRequest): Promise<Composition> {
    const saved = toComposition(
      await this.api.post<CompositionDto>('compositions', toBody(payload)),
    );
    this._items.update((items) => [...items, saved]);
    return saved;
  }

  async update(id: number, payload: SaveCompositionRequest): Promise<Composition> {
    const saved = toComposition(
      await this.api.put<CompositionDto>(`compositions/${id}`, toBody(payload)),
    );
    this._items.update((items) => items.map((c) => (c.id === id ? saved : c)));
    return saved;
  }

  async delete(id: number): Promise<void> {
    await this.api.delete(`compositions/${id}`);
    this._items.update((items) => items.filter((c) => c.id !== id));
  }
}
