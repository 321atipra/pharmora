/**
 * Pack Size master — how a medicine is packed, e.g. "Strip of 10 Tablets",
 * "Strip of 30 Tablets", "Bottle of 100 ml". A medicine picks one pack size;
 * quantity = sellable units in one pack (used for loose sale and stock).
 */
export interface PackUnit {
  id: number;
  /** Strip, Bottle, Box, Tube… */
  packType: string;
  /** Units in one pack, e.g. 10. */
  quantity: number;
  /** Tablets, Capsules, ml, g… */
  baseUnit: string;
  /** Medicines with a pack of this size (from the API; blocks delete when > 0). */
  medicineCount: number;
}

export type CreatePackUnitRequest = Omit<PackUnit, 'id' | 'medicineCount'>;

/** Pack type choices. */
export const PACK_TYPES: readonly string[] = [
  'Strip',
  'Bottle',
  'Box',
  'Tube',
  'Vial',
  'Ampoule',
  'Sachet',
  'Jar',
  'Pouch',
  'Other',
];

/** Base unit choices (what one pack contains). */
export const BASE_UNITS: readonly string[] = [
  'Tablets',
  'Capsules',
  'ml',
  'g',
  'Units',
  'Doses',
  'Pieces',
];

/**
 * Measured contents (a 60 ml syrup, a 30 g tube, a 200-dose inhaler) are sold
 * as one whole pack, not split.
 */
export const MEASURED_UNITS: readonly string[] = ['ml', 'g', 'Doses'];

/**
 * Sellable units in one pack: the count for counted units (Strip of 10
 * Tablets → 10), 1 for measured contents (Bottle of 60 ml → 1).
 */
export function sellableUnitsPerPack(unit: Pick<PackUnit, 'quantity' | 'baseUnit'>): number {
  return MEASURED_UNITS.includes(unit.baseUnit) ? 1 : unit.quantity;
}

/** Units per pack as shown on forms — just the number: "10", or "1" for a bottle / tube. */
export function unitsPerPackLabel(unit: Pick<PackUnit, 'quantity' | 'baseUnit'>): string {
  return String(sellableUnitsPerPack(unit));
}

/** Display name, e.g. "Strip of 10 Tablets", "Bottle of 100 ml". */
export function packUnitLabel(unit: Pick<PackUnit, 'packType' | 'quantity' | 'baseUnit'>): string {
  return `${unit.packType} of ${unit.quantity} ${unit.baseUnit}`;
}
