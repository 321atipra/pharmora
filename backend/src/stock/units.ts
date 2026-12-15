import { round2 } from '../common/money';

/**
 * Stock is counted in loose units (tablets, capsules …); prices and costs
 * stay per pack. A pack holds `quantity` units. Packs measured by volume or
 * weight (a 60 ml bottle, a 30 g tube) aren't sold loose: their unit is the
 * whole pack.
 */
export interface PackInfo {
  packType: string;
  quantity: number;
  baseUnit: string;
}

/** Base units that measure contents rather than count them. */
export const MEASURED_UNITS = ['ml', 'g'];

const isMeasured = (p: PackInfo): boolean =>
  MEASURED_UNITS.includes(p.baseUnit.trim().toLowerCase());

/** Sellable units in one pack (1 for bottles / tubes). */
export const perPack = (p: PackInfo): number =>
  isMeasured(p) ? 1 : Math.max(1, p.quantity);

/** Name of the sellable unit: "Tablets", or the pack type for bottles. */
export const saleUnit = (p: PackInfo): string =>
  perPack(p) === 1 ? p.packType : p.baseUnit;

/** Units → packs, e.g. 35 tablets of a 10's strip = 3.5. */
export const toPacks = (units: number, p: PackInfo): number =>
  round2(units / perPack(p));

/** Money for `units` when `pricePerPack` is per pack. */
export const unitsValue = (
  units: number,
  pricePerPack: number,
  p: PackInfo,
): number => (units * pricePerPack) / perPack(p);

/**
 * "3 Strip + 5 Tablets", "2 Strip", "5 Tablets". A pack of one unit
 * (a bottle, a tube) shows just the count: "4 Bottle".
 */
export function qtyLabel(units: number, p: PackInfo): string {
  const size = perPack(p);
  if (size === 1) return `${units} ${p.packType}`;
  const packs = Math.floor(units / size);
  const loose = units % size;
  const parts: string[] = [];
  if (packs > 0) parts.push(`${packs} ${p.packType}`);
  if (loose > 0 || packs === 0) parts.push(`${loose} ${p.baseUnit}`);
  return parts.join(' + ');
}

/** Fields every stock view carries so screens can show packs and units. */
export const unitFields = (units: number, p: PackInfo) => ({
  unitsPerPack: perPack(p),
  saleUnit: saleUnit(p),
  packType: p.packType,
  qtyLabel: qtyLabel(units, p),
});
