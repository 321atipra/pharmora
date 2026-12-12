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
}

export type CreatePackUnitRequest = Omit<PackUnit, 'id'>;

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

/** Display name, e.g. "Strip of 10 Tablets", "Bottle of 100 ml". */
export function packUnitLabel(unit: Pick<PackUnit, 'packType' | 'quantity' | 'baseUnit'>): string {
  return `${unit.packType} of ${unit.quantity} ${unit.baseUnit}`;
}
