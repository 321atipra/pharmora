/**
 * Medicine domain constants (TS-08 / ARCH-07).
 * Values are verbatim copies of the string unions in
 * `core/interface/medicine.interface.ts` and the medicine option arrays.
 * Statuses (Active / Inactive) are reused from `StatusConstant`.
 */
export enum MedicineScheduleType {
  OTC = 'OTC',
  H = 'H',
  H1 = 'H1',
  X = 'X',
}

export enum MedicinePrescriptionRequired {
  YES = 'Yes',
  NO = 'No',
}

export enum MedicinePackType {
  STRIP = 'Strip',
  BOX = 'Box',
  LOOSE = 'Loose',
}

export enum MedicineUnitOfMeasure {
  TABLET = 'Tablet',
  CAPSULE = 'Capsule',
  VIAL = 'Vial',
  SACHET = 'Sachet',
  BOTTLE = 'Bottle',
  TUBE = 'Tube',
}

/** Medicine type (dosage form) choices — stored in Medicine.unitOfMeasure. */
export const MEDICINE_TYPES: readonly string[] = [
  'Tablet',
  'Capsule',
  'Syrup',
  'Suspension',
  'Injection',
  'Drops',
  'Cream',
  'Ointment',
  'Gel',
  'Lotion',
  'Powder',
  'Sachet',
  'Inhaler',
  'Spray',
  'Other',
];
