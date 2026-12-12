import { Injectable, signal } from '@angular/core';
import {
  CreateMedicineRequest,
  GstSlab,
  Medicine,
  MedicinePack,
} from '../interface/medicine.interface';

/** MED-0001 style medicine code. */
export function medicineCode(id: number): string {
  return `MED-${String(id).padStart(4, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class MedicineService {
  private readonly _items = signal<Medicine[]>([
    {
      id: 1,
      genericName: 'Paracetamol 650mg',
      brandName: 'Dolo 650',
      manufacturer: 'Micro Labs',
      category: 'Analgesics',
      subCategory: 'Antipyretics',
      scheduleType: 'OTC',
      prescriptionRequired: 'No',
      hsnCode: '30049099',
      gstSlab: 12,
      unitOfMeasure: 'Tablet',
      packType: 'Strip',
      baseUnitConversionFactor: 15,
      reorderLevel: 100,
      rackLocation: 'A1-03',
      barcode: '8901234500011',
      packs: [
        {
          packUnitId: 2,
          sku: 'MED-0001-P1',
          barcode: '8901234500011',
          hsnCode: '30049099',
          gstSlab: 12,
        },
      ],
      mrp: 32.5,
      status: 'Active',
      inUse: true,
    },
    {
      id: 2,
      genericName: 'Amoxicillin 500mg',
      brandName: 'Mox 500',
      manufacturer: 'Sun Pharma',
      category: 'Antibiotics',
      subCategory: 'Penicillins',
      scheduleType: 'H',
      prescriptionRequired: 'Yes',
      hsnCode: '30042019',
      gstSlab: 12,
      unitOfMeasure: 'Capsule',
      packType: 'Strip',
      baseUnitConversionFactor: 10,
      reorderLevel: 80,
      rackLocation: 'B2-11',
      barcode: '8901234500028',
      packs: [
        {
          packUnitId: 4,
          sku: 'MED-0002-P1',
          barcode: '8901234500028',
          hsnCode: '30042019',
          gstSlab: 12,
        },
      ],
      mrp: 68.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 3,
      genericName: 'Azithromycin 250mg',
      brandName: 'Azithral 250',
      manufacturer: 'Alembic',
      category: 'Antibiotics',
      subCategory: 'Macrolides',
      scheduleType: 'H1',
      prescriptionRequired: 'Yes',
      hsnCode: '30042019',
      gstSlab: 12,
      unitOfMeasure: 'Tablet',
      packType: 'Strip',
      baseUnitConversionFactor: 6,
      reorderLevel: 60,
      rackLocation: 'B3-04',
      barcode: '8901234500035',
      packs: [
        {
          packUnitId: 15,
          sku: 'MED-0003-P1',
          barcode: '8901234500035',
          hsnCode: '30042019',
          gstSlab: 12,
        },
      ],
      mrp: 118.5,
      status: 'Active',
      inUse: true,
    },
    {
      id: 4,
      genericName: 'Pantoprazole 40mg',
      brandName: 'Pan 40',
      manufacturer: 'Alkem',
      category: 'Antacids',
      subCategory: 'Proton Pump Inhibitors',
      scheduleType: 'H',
      prescriptionRequired: 'Yes',
      hsnCode: '30049099',
      gstSlab: 12,
      unitOfMeasure: 'Tablet',
      packType: 'Strip',
      baseUnitConversionFactor: 15,
      reorderLevel: 90,
      rackLocation: 'C1-07',
      barcode: '8901234500042',
      packs: [
        {
          packUnitId: 2,
          sku: 'MED-0004-P1',
          barcode: '8901234500042',
          hsnCode: '30049099',
          gstSlab: 12,
        },
      ],
      mrp: 96.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 5,
      genericName: 'Cetirizine 10mg',
      brandName: 'Cetzine',
      manufacturer: 'Dr. Reddys',
      category: 'Antihistamines',
      subCategory: 'Second Generation',
      scheduleType: 'OTC',
      prescriptionRequired: 'No',
      hsnCode: '30049099',
      gstSlab: 5,
      unitOfMeasure: 'Tablet',
      packType: 'Strip',
      baseUnitConversionFactor: 10,
      reorderLevel: 120,
      rackLocation: 'A2-09',
      barcode: '8901234500059',
      packs: [
        {
          packUnitId: 1,
          sku: 'MED-0005-P1',
          barcode: '8901234500059',
          hsnCode: '30049099',
          gstSlab: 5,
        },
      ],
      mrp: 28.0,
      status: 'Active',
      inUse: false,
    },
    {
      id: 6,
      genericName: 'Metformin 500mg',
      brandName: 'Glycomet 500',
      manufacturer: 'USV',
      category: 'Antidiabetics',
      subCategory: 'Biguanides',
      scheduleType: 'H',
      prescriptionRequired: 'Yes',
      hsnCode: '30049099',
      gstSlab: 5,
      unitOfMeasure: 'Tablet',
      packType: 'Strip',
      baseUnitConversionFactor: 20,
      reorderLevel: 150,
      rackLocation: 'D1-02',
      barcode: '8901234500066',
      packs: [
        {
          packUnitId: 16,
          sku: 'MED-0006-P1',
          barcode: '8901234500066',
          hsnCode: '30049099',
          gstSlab: 5,
        },
      ],
      mrp: 24.5,
      status: 'Active',
      inUse: true,
    },
    {
      id: 7,
      genericName: 'Insulin Glargine 100IU',
      brandName: 'Lantus',
      manufacturer: 'Sanofi',
      category: 'Antidiabetics',
      subCategory: 'Insulins',
      scheduleType: 'H1',
      prescriptionRequired: 'Yes',
      hsnCode: '30043900',
      gstSlab: 5,
      unitOfMeasure: 'Vial',
      packType: 'Box',
      baseUnitConversionFactor: 1,
      reorderLevel: 25,
      rackLocation: 'F1-01',
      barcode: '8901234500073',
      packs: [
        {
          packUnitId: 10,
          sku: 'MED-0007-P1',
          barcode: '8901234500073',
          hsnCode: '30043900',
          gstSlab: 5,
        },
      ],
      mrp: 852.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 8,
      genericName: 'Vitamin D3 60000 IU',
      brandName: 'Uprise D3',
      manufacturer: 'Alkem',
      category: 'Vitamins',
      subCategory: 'Fat Soluble',
      scheduleType: 'OTC',
      prescriptionRequired: 'No',
      hsnCode: '30045090',
      gstSlab: 18,
      unitOfMeasure: 'Sachet',
      packType: 'Box',
      baseUnitConversionFactor: 4,
      reorderLevel: 40,
      rackLocation: 'E2-05',
      barcode: '8901234500080',
      packs: [
        {
          packUnitId: 17,
          sku: 'MED-0008-P1',
          barcode: '8901234500080',
          hsnCode: '30045090',
          gstSlab: 18,
        },
      ],
      mrp: 132.0,
      status: 'Active',
      inUse: false,
    },
    {
      id: 9,
      genericName: 'Alprazolam 0.5mg',
      brandName: 'Alprax 0.5',
      manufacturer: 'Torrent',
      category: 'Psychotropics',
      subCategory: 'Benzodiazepines',
      scheduleType: 'X',
      prescriptionRequired: 'Yes',
      hsnCode: '30049099',
      gstSlab: 12,
      unitOfMeasure: 'Tablet',
      packType: 'Strip',
      baseUnitConversionFactor: 15,
      reorderLevel: 30,
      rackLocation: 'G1-01',
      barcode: '8901234500097',
      packs: [
        {
          packUnitId: 2,
          sku: 'MED-0009-P1',
          barcode: '8901234500097',
          hsnCode: '30049099',
          gstSlab: 12,
        },
      ],
      mrp: 54.0,
      status: 'Active',
      inUse: true,
    },
    {
      id: 10,
      genericName: 'ORS Sachet',
      brandName: 'Electral',
      manufacturer: 'FDC',
      category: 'Electrolytes',
      subCategory: 'Rehydration',
      scheduleType: 'OTC',
      prescriptionRequired: 'No',
      hsnCode: '30049099',
      gstSlab: 0,
      unitOfMeasure: 'Sachet',
      packType: 'Loose',
      baseUnitConversionFactor: 1,
      reorderLevel: 200,
      rackLocation: 'A3-12',
      barcode: '8901234500103',
      packs: [
        {
          packUnitId: 11,
          sku: 'MED-0010-P1',
          barcode: '8901234500103',
          hsnCode: '30049099',
          gstSlab: 0,
        },
      ],
      mrp: 22.0,
      status: 'Inactive',
      inUse: false,
    },
  ]);
  private nextId = 11;

  getAll(): Medicine[] {
    return this._items();
  }

  /** Code of a saved medicine (seed data has none stored). */
  codeOf(m: Medicine): string {
    return m.code || medicineCode(m.id);
  }

  /** BRD 3.2 — a pack barcode must be unique across every medicine's packs. */
  isPackBarcodeTaken(barcode: string, excludeMedicineId?: number): boolean {
    const code = barcode.trim();
    return this._items().some(
      (m) =>
        m.id !== excludeMedicineId &&
        (m.barcode === code || (m.packs ?? []).some((p) => p.barcode === code)),
    );
  }

  /** Give every pack without a SKU the next free <code>-P<n>. */
  private withSkus(code: string, packs: MedicinePack[] | undefined): MedicinePack[] | undefined {
    if (!packs) return packs;
    let next =
      Math.max(0, ...packs.map((p) => Number(p.sku?.split('-P')[1]) || 0)) + 1;
    return packs.map((p) => (p.sku ? p : { ...p, sku: `${code}-P${next++}` }));
  }

  getById(id: number): Medicine | undefined {
    return this._items().find((i) => i.id === id);
  }

  /** BR-MED-04 — barcode must be unique across all Active medicines. */
  isBarcodeTaken(barcode: string, excludeId?: number): boolean {
    return this._items().some(
      (i) =>
        i.status === 'Active' && i.barcode === barcode && i.id !== excludeId,
    );
  }

  create(payload: CreateMedicineRequest): Medicine {
    const id = this.nextId++;
    const code = medicineCode(id);
    const item: Medicine = {
      ...payload,
      id,
      code,
      packs: this.withSkus(code, payload.packs),
    };
    this._items.update((items) => [...items, item]);
    return item;
  }

  /**
   * Apply a category / sub-category change to every medicine under it
   * (medicines store both by name and take GST from the sub-category).
   * subCategory null = all medicines of the category.
   */
  cascadeCategory(
    category: string,
    subCategory: string | null,
    changes: Partial<Pick<Medicine, 'category' | 'subCategory' | 'gstSlab'>>,
  ): void {
    this._items.update((items) =>
      items.map((m) =>
        m.category === category &&
        (subCategory === null || m.subCategory === subCategory)
          ? { ...m, ...changes }
          : m,
      ),
    );
  }

  /** Move medicines of a sub-category from its old GST rate to the new one. */
  cascadeGst(
    category: string,
    subCategory: string,
    oldRate: GstSlab | null,
    newRate: GstSlab,
  ): void {
    this._items.update((items) =>
      items.map((m) =>
        m.category === category &&
        m.subCategory === subCategory &&
        (oldRate === null || m.gstSlab === oldRate)
          ? {
              ...m,
              gstSlab: newRate,
              packs: m.packs?.map((p) =>
                oldRate === null || p.gstSlab === oldRate ? { ...p, gstSlab: newRate } : p,
              ),
            }
          : m,
      ),
    );
  }

  update(id: number, payload: Partial<CreateMedicineRequest>): void {
    this._items.update((items) =>
      items.map((i) =>
        i.id === id
          ? { ...i, ...payload, packs: this.withSkus(this.codeOf(i), payload.packs ?? i.packs) }
          : i,
      ),
    );
  }

  /** BR-MED-02 — soft delete (deactivate) when the medicine is in use. */
  deactivate(id: number): void {
    this._items.update((items) =>
      items.map((i) => (i.id === id ? { ...i, status: 'Inactive' } : i)),
    );
  }

  delete(id: number): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }
}
