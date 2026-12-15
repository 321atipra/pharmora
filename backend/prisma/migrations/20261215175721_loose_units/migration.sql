-- AlterTable
ALTER TABLE "sales_invoices" ADD COLUMN     "taxable_total" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "sales_items" ADD COLUMN     "gst_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "taxable_value" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "units_per_pack" INTEGER NOT NULL DEFAULT 1;

-- ── Data: stock is now counted in loose units, not packs ──
-- Units per pack: the pack quantity, except packs measured in ml or g
-- (bottles, tubes), which are counted whole (1). Same rule as src/stock/units.ts.

-- batches: packs on hand → units
UPDATE "batches" b
SET "qty_on_hand" = b."qty_on_hand" * (CASE WHEN lower(pu."base_unit") IN ('ml', 'g') THEN 1 ELSE GREATEST(pu."quantity", 1) END)
FROM "pack_units" pu
WHERE pu."id" = b."pack_unit_id";

-- stock movements: packs in/out → units (value is unchanged)
UPDATE "stock_movements" m
SET "in_qty" = m."in_qty" * (CASE WHEN lower(pu."base_unit") IN ('ml', 'g') THEN 1 ELSE GREATEST(pu."quantity", 1) END),
    "out_qty" = m."out_qty" * (CASE WHEN lower(pu."base_unit") IN ('ml', 'g') THEN 1 ELSE GREATEST(pu."quantity", 1) END)
FROM "batches" b
JOIN "pack_units" pu ON pu."id" = b."pack_unit_id"
WHERE b."id" = m."batch_id";

-- sold lines: packs → units; split the stored amount (GST included) into
-- taxable value and GST
UPDATE "sales_items" si
SET "units_per_pack" = (CASE WHEN lower(pu."base_unit") IN ('ml', 'g') THEN 1 ELSE GREATEST(pu."quantity", 1) END),
    "qty" = si."qty" * (CASE WHEN lower(pu."base_unit") IN ('ml', 'g') THEN 1 ELSE GREATEST(pu."quantity", 1) END),
    "taxable_value" = ROUND(si."line_total" / (1 + si."gst_rate" / 100.0), 2),
    "gst_amount" = si."line_total" - ROUND(si."line_total" / (1 + si."gst_rate" / 100.0), 2)
FROM "batches" b
JOIN "pack_units" pu ON pu."id" = b."pack_unit_id"
WHERE b."id" = si."batch_id";

UPDATE "sales_invoices" s
SET "taxable_total" = t."taxable"
FROM (
  SELECT "invoice_id", SUM("taxable_value") AS "taxable"
  FROM "sales_items"
  GROUP BY "invoice_id"
) t
WHERE t."invoice_id" = s."id";
