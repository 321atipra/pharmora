export type ScheduleType = 'OTC' | 'H' | 'H1' | 'X';
export type PrescriptionRequired = 'Yes' | 'No';
export type PackType = 'Strip' | 'Box' | 'Loose';
export type MedicineStatus = 'Active' | 'Inactive';
export type GstSlab = 0 | 5 | 12 | 18 | 28;

export interface Medicine {
  id: number;
  genericName: string;
  brandName: string;
  manufacturer: string;
  category: string;
  subCategory: string;
  scheduleType: ScheduleType;
  prescriptionRequired: PrescriptionRequired;
  hsnCode: string;
  gstSlab: GstSlab;
  /** Medicine type / form: Tablet, Syrup… */
  unitOfMeasure: string;
  packType: PackType;
  /** Pack sizes this medicine comes in (Pack Size master ids), e.g. strip of 15 + box of 10 strips. */
  packUnitIds?: number[];
  baseUnitConversionFactor: number;
  reorderLevel: number;
  rackLocation: string;
  barcode: string;
  mrp: number;
  status: MedicineStatus;
  /** True when the medicine has stock on hand or is referenced by a transaction — hard delete is blocked (BR-MED-02). */
  inUse: boolean;
}

export type CreateMedicineRequest = Omit<Medicine, 'id'>;
