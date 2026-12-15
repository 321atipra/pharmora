import { Injectable, inject, signal } from '@angular/core';
import {
  GstSlab,
  Medicine,
  PackType,
  SaveMedicineRequest,
  ScheduleType,
} from '../interface/medicine.interface';
import { sellableUnitsPerPack } from '../interface/pack-unit.interface';
import { ApiService, str } from './api.service';
import { CategoryService } from './category.service';
import { CompositionService } from './composition.service';
import type { Loadable } from './data-sync.service';
import { PackUnitService } from './pack-unit.service';

/** MED-0001 style medicine code. */
export function medicineCode(id: number): string {
  return `MED-${String(id).padStart(4, '0')}`;
}

/** Medicine as GET /api/medicines returns it. */
interface MedicineDto {
  id: number;
  code: string;
  brandName: string;
  strength: string | null;
  genericName: string;
  compositions: { id: number; name: string }[];
  manufacturer: string;
  subCategoryId: number;
  subCategory: string;
  category: string;
  gstSlab: number | null;
  scheduleType: ScheduleType;
  prescriptionRequired: boolean;
  reorderLevel: number;
  rackLocation: string | null;
  mrp: number;
  status: 'Active' | 'Inactive';
  inUse: boolean;
  packs: {
    id: number;
    packUnitId: number;
    packName: string;
    medicineType: string;
    sku: string;
    barcode: string | null;
    hsnCode: string;
  }[];
}

/** "Strip of 10 Tablets" → its parts. */
function parsePackName(name: string): { packType: string; quantity: number; baseUnit: string } | null {
  const match = /^(.+) of (\d+) (.+)$/.exec(name ?? '');
  return match ? { packType: match[1], quantity: Number(match[2]), baseUnit: match[3] } : null;
}

function toPackType(packType: string | undefined): PackType {
  return packType === 'Strip' || packType === 'Box' ? packType : 'Loose';
}

/**
 * The API keeps GST, HSN, barcode and type per pack / sub-category; the
 * medicine-level copies the other screens read mirror the first pack.
 */
const toMedicine = (m: MedicineDto): Medicine => {
  const gstSlab = (m.gstSlab ?? 0) as GstSlab;
  const first = m.packs[0];
  const firstUnit = first ? parsePackName(first.packName) : null;
  return {
    id: m.id,
    code: m.code,
    genericName: m.genericName,
    compositionIds: m.compositions.map((c) => c.id),
    brandName: m.brandName,
    strength: m.strength ?? undefined,
    manufacturer: m.manufacturer,
    category: m.category,
    subCategory: m.subCategory,
    subCategoryId: m.subCategoryId,
    scheduleType: m.scheduleType,
    prescriptionRequired: m.prescriptionRequired ? 'Yes' : 'No',
    hsnCode: first?.hsnCode ?? '',
    gstSlab,
    unitOfMeasure: first?.medicineType ?? '',
    packType: toPackType(firstUnit?.packType),
    packs: m.packs.map((p) => ({
      id: p.id,
      medicineType: p.medicineType,
      packUnitId: p.packUnitId,
      packName: p.packName,
      sku: p.sku,
      barcode: p.barcode ?? undefined,
      hsnCode: p.hsnCode,
      gstSlab,
    })),
    baseUnitConversionFactor: firstUnit ? sellableUnitsPerPack(firstUnit) : 1,
    reorderLevel: m.reorderLevel,
    rackLocation: str(m.rackLocation),
    barcode: str(first?.barcode),
    mrp: m.mrp,
    status: m.status,
    inUse: m.inUse,
  };
};

/** Exactly the fields the API accepts. */
const toBody = (p: SaveMedicineRequest): SaveMedicineRequest => ({
  brandName: p.brandName,
  strength: p.strength,
  manufacturer: p.manufacturer,
  subCategoryId: p.subCategoryId,
  compositionIds: p.compositionIds,
  scheduleType: p.scheduleType,
  prescriptionRequired: p.prescriptionRequired,
  reorderLevel: p.reorderLevel,
  rackLocation: p.rackLocation,
  mrp: p.mrp,
  status: p.status,
  packs: p.packs.map((k) => ({
    id: k.id,
    packUnitId: k.packUnitId,
    medicineType: k.medicineType,
    barcode: k.barcode,
    hsnCode: k.hsnCode,
  })),
});

/**
 * Medicines from the API, cached in a signal so screens can read them
 * synchronously. Changes go to the server first; the cache is updated only
 * when the server accepts them (errors are thrown to the caller).
 */
@Injectable({ providedIn: 'root' })
export class MedicineService implements Loadable {
  private readonly api = inject(ApiService);
  // their lists show medicine counts (injected directly rather than through
  // DataSyncService, which imports this file)
  private readonly counted = [
    inject(PackUnitService),
    inject(CompositionService),
    inject(CategoryService),
  ];
  private readonly _items = signal<Medicine[]>([]);

  readonly items = this._items.asReadonly();

  async load(): Promise<void> {
    const rows = await this.api.get<MedicineDto[]>('medicines');
    this._items.set(rows.map(toMedicine));
  }

  getAll(): Medicine[] {
    return this._items();
  }

  getById(id: number): Medicine | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** Code of a medicine (the server assigns it). */
  codeOf(m: Medicine): string {
    return m.code || medicineCode(m.id);
  }

  /** The save request that leaves a cached medicine as it is. */
  toRequest(m: Medicine): SaveMedicineRequest {
    return {
      brandName: m.brandName,
      strength: m.strength,
      manufacturer: m.manufacturer,
      subCategoryId: m.subCategoryId,
      compositionIds: m.compositionIds,
      scheduleType: m.scheduleType,
      prescriptionRequired: m.prescriptionRequired === 'Yes',
      reorderLevel: m.reorderLevel,
      rackLocation: m.rackLocation,
      mrp: m.mrp,
      status: m.status,
      packs: (m.packs ?? []).map((p) => ({
        id: p.id,
        packUnitId: p.packUnitId,
        medicineType: p.medicineType ?? m.unitOfMeasure,
        barcode: p.barcode,
        hsnCode: p.hsnCode,
      })),
    };
  }

  async create(payload: SaveMedicineRequest): Promise<Medicine> {
    const saved = toMedicine(await this.api.post<MedicineDto>('medicines', toBody(payload)));
    this._items.update((items) => [...items, saved]);
    this.refreshCounts();
    return saved;
  }

  async update(id: number, payload: SaveMedicineRequest): Promise<Medicine> {
    const saved = toMedicine(await this.api.put<MedicineDto>(`medicines/${id}`, toBody(payload)));
    this._items.update((items) => items.map((i) => (i.id === id ? saved : i)));
    this.refreshCounts();
    return saved;
  }

  /** BR-MED-02 — soft delete (deactivate) when the medicine is in use. */
  async deactivate(id: number): Promise<Medicine> {
    const current = this.getById(id);
    if (!current) throw new Error('Medicine not found.');
    return this.update(id, { ...this.toRequest(current), status: 'Inactive' });
  }

  /** The server refuses when the medicine has stock or transactions. */
  async delete(id: number): Promise<void> {
    await this.api.delete(`medicines/${id}`);
    this._items.update((items) => items.filter((i) => i.id !== id));
    this.refreshCounts();
  }

  /**
   * Pack sizes, generic names and categories show how many medicines use
   * them; reload those in the background (the save itself has succeeded).
   */
  private refreshCounts(): void {
    for (const cache of this.counted) {
      cache.load().catch(() => undefined);
    }
  }
}
