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

/**
 * Which pack base units fit each medicine type — a Tablet is packed in
 * tablets (strip/bottle/box of N tablets), never in ml. Missing type = any.
 */
export const MEDICINE_TYPE_UNITS: Readonly<Record<string, readonly string[]>> = {
  Tablet: ['Tablets'],
  Capsule: ['Capsules'],
  Syrup: ['ml'],
  Suspension: ['ml'],
  Injection: ['ml', 'Units'],
  Drops: ['ml'],
  Lotion: ['ml'],
  Cream: ['g'],
  Ointment: ['g'],
  Gel: ['g'],
  Powder: ['g', 'Units'],
  Sachet: ['Units', 'g'],
  Inhaler: ['Doses'],
  Spray: ['Doses', 'ml'],
};

/** Common generic names / active ingredients offered in the Composition picker. */
export const MEDICINE_COMPOSITIONS: readonly string[] = [
  'Aceclofenac',
  'Albendazole',
  'Alprazolam',
  'Ambroxol',
  'Amlodipine',
  'Amoxicillin',
  'Atorvastatin',
  'Azithromycin',
  'Caffeine',
  'Calcium Carbonate',
  'Cefixime',
  'Cetirizine',
  'Chlorpheniramine',
  'Cholecalciferol (Vitamin D3)',
  'Ciprofloxacin',
  'Clavulanic Acid',
  'Clopidogrel',
  'Dextromethorphan',
  'Diclofenac',
  'Domperidone',
  'Doxycycline',
  'Folic Acid',
  'Glimepiride',
  'Guaifenesin',
  'Ibuprofen',
  'Insulin Glargine',
  'Levocetirizine',
  'Losartan',
  'Metformin',
  'Metronidazole',
  'Montelukast',
  'Multivitamin',
  'Omeprazole',
  'Ondansetron',
  'Oral Rehydration Salts',
  'Pantoprazole',
  'Paracetamol',
  'Phenylephrine',
  'Ranitidine',
  'Rosuvastatin',
  'Salbutamol',
  'Telmisartan',
  'Zinc',
];
