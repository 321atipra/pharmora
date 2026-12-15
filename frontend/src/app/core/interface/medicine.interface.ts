export type ScheduleType = 'OTC' | 'H' | 'H1' | 'X';
export type PrescriptionRequired = 'Yes' | 'No';
export type PackType = 'Strip' | 'Box' | 'Loose';
export type MedicineStatus = 'Active' | 'Inactive';
export type GstSlab = 0 | 5 | 12 | 18 | 28;

/** One pack the store buys / sells the medicine in (BRD 3.2). */
export interface MedicinePack {
  /** Saved pack id (absent on a pack not saved yet). */
  id?: number;
  /** Medicine type / form of this pack: Tablet, Syrup… */
  medicineType?: string;
  /** Pack Size master id — gives pack name, units per pack and base unit. */
  packUnitId: number;
  /** e.g. "Strip of 10 Tablets". */
  packName?: string;
  /** Unique pack code, system-generated (e.g. MED-0001-P1). */
  sku: string;
  /** Optional; unique across all packs when entered. */
  barcode?: string;
  hsnCode: string;
  gstSlab: GstSlab;
}

export interface Medicine {
  id: number;
  /** System-generated unique code, e.g. MED-0001. */
  code?: string;
  /** Generic name / composition, e.g. "Paracetamol + Caffeine". */
  genericName: string;
  /** Generic name (composition master) ids, in display order. */
  compositionIds: number[];
  brandName: string;
  /** e.g. "500 mg" or "5 mg/5 ml" (optional). */
  strength?: string;
  manufacturer: string;
  category: string;
  subCategory: string;
  /** Sub-category id — GST comes from it. */
  subCategoryId: number;
  scheduleType: ScheduleType;
  prescriptionRequired: PrescriptionRequired;
  hsnCode: string;
  gstSlab: GstSlab;
  /** Medicine type / form: Tablet, Syrup… */
  unitOfMeasure: string;
  packType: PackType;
  /** Pack configuration rows (BRD 3.2). Medicine-level hsnCode / gstSlab / barcode mirror the first pack. */
  packs?: MedicinePack[];
  baseUnitConversionFactor: number;
  reorderLevel: number;
  rackLocation: string;
  barcode: string;
  mrp: number;
  status: MedicineStatus;
  /** True when the medicine has stock on hand or is referenced by a transaction — hard delete is blocked (BR-MED-02). */
  inUse: boolean;
}

/** One pack row of a save request (POST / PUT /api/medicines). */
export interface SaveMedicinePackRequest {
  /** Existing pack id when editing (keeps its SKU); omit for a new pack. */
  id?: number;
  packUnitId: number;
  medicineType: string;
  barcode?: string;
  /** 4–8 digits. */
  hsnCode: string;
}

/**
 * Body of POST / PUT /api/medicines. The server assigns the code and pack
 * SKUs; GST comes from the sub-category; packs left out of a PUT are removed.
 */
export interface SaveMedicineRequest {
  brandName: string;
  strength?: string;
  manufacturer?: string;
  subCategoryId: number;
  compositionIds: number[];
  scheduleType: ScheduleType;
  prescriptionRequired: boolean;
  reorderLevel: number;
  rackLocation?: string;
  mrp: number;
  status: MedicineStatus;
  packs: SaveMedicinePackRequest[];
}
