import { BillTotals, GstSummaryRow } from '../interface/pos-billing.interface';

/** Rounds to paise (same rule as the server). */
export const round2 = (n: number): number => Math.round(n * 100) / 100;

/** One bill line as the bill maths needs it. */
export interface BillLineInput {
  /** Loose units sold (tablets, capsules … or whole bottles). */
  qty: number;
  /** Price per pack, GST included. */
  rate: number;
  unitsPerPack: number;
  discountPct: number;
  gstRate: number;
}

/** Money of one line: everything is GST inclusive except `taxable`. */
export interface BillLineMoney {
  gross: number;
  discount: number;
  total: number;
  taxable: number;
  gst: number;
}

/**
 * One line, exactly as the server prices it: prices include GST, so the
 * taxable value and the GST inside the line are worked out backwards.
 */
export function lineMoney(l: BillLineInput): BillLineMoney {
  const gross = round2((l.qty * l.rate) / Math.max(1, l.unitsPerPack));
  const discount = round2((gross * l.discountPct) / 100);
  const total = round2(gross - discount);
  const taxable = round2(total / (1 + l.gstRate / 100));
  const gst = round2(total - taxable);
  return { gross, discount, total, taxable, gst };
}

/**
 * Bill totals, a port of the server's billMoney(): GST is not added on top;
 * the bill discount comes off the total and the total is rounded to the rupee.
 */
export function billTotals(lines: BillLineInput[], billDiscount: number): BillTotals {
  let subTotal = 0;
  let itemDiscount = 0;
  let gstTotal = 0;
  let taxableTotal = 0;
  const byRate = new Map<number, { taxable: number; gst: number }>();
  for (const l of lines) {
    const m = lineMoney(l);
    subTotal += m.gross;
    itemDiscount += m.discount;
    gstTotal += m.gst;
    taxableTotal += m.taxable;
    const r = byRate.get(l.gstRate) ?? { taxable: 0, gst: 0 };
    r.taxable += m.taxable;
    r.gst += m.gst;
    byRate.set(l.gstRate, r);
  }
  const raw = Math.max(0, round2(subTotal - itemDiscount - billDiscount));
  const grandTotal = Math.round(raw);
  const gstSummary: GstSummaryRow[] = [...byRate.entries()]
    .sort(([a], [b]) => a - b)
    .map(([gstRate, r]) => {
      const cgst = round2(r.gst / 2);
      return { gstRate, taxable: round2(r.taxable), cgst, sgst: round2(r.gst - cgst) };
    });
  return {
    subTotal: round2(subTotal),
    itemDiscount: round2(itemDiscount),
    billDiscount: round2(billDiscount),
    taxableTotal: round2(taxableTotal),
    gstTotal: round2(gstTotal),
    cgst: round2(gstSummary.reduce((s, g) => s + g.cgst, 0)),
    sgst: round2(gstSummary.reduce((s, g) => s + g.sgst, 0)),
    gstSummary,
    roundOff: round2(grandTotal - raw),
    grandTotal,
  };
}

/** Loose units → whole packs + loose units (e.g. 35 of a 10's strip = 3 + 5). */
export function splitUnits(units: number, unitsPerPack: number): { packs: number; loose: number } {
  const size = Math.max(1, unitsPerPack);
  return { packs: Math.floor(units / size), loose: units % size };
}

/**
 * Same wording the server uses: "3 Strip + 5 Tablets", "2 Strip",
 * "5 Tablets"; a pack of one unit shows just the count ("4 Bottle").
 */
export function formatQty(
  units: number,
  unitsPerPack: number,
  packType: string,
  saleUnit: string,
): string {
  if (unitsPerPack <= 1) return `${units} ${packType || saleUnit}`.trim();
  const { packs, loose } = splitUnits(units, unitsPerPack);
  const parts: string[] = [];
  if (packs > 0) parts.push(`${packs} ${packType}`);
  if (loose > 0 || packs === 0) parts.push(`${loose} ${saleUnit}`);
  return parts.join(' + ');
}
