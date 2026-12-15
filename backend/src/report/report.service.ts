import { BadRequestException, Injectable } from '@nestjs/common';
import { daysUntil, isoDate, toDate, today } from '../common/dates';
import { num, round2 } from '../common/money';
import { DATE_RULE } from '../common/rules';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { BATCH_STATE } from '../stock/stock-ledger';
import { perPack, qtyLabel, toPacks, unitsValue } from '../stock/units';

const FINAL = ['Paid', 'Credit'];

export interface DateRange {
  from: string;
  to: string;
}

/** Defaults to the current month up to today. */
export function range(from?: string, to?: string): DateRange {
  const t = today();
  const r = { from: from ?? `${t.slice(0, 7)}-01`, to: to ?? t };
  if (!DATE_RULE.test(r.from) || !DATE_RULE.test(r.to)) {
    throw new BadRequestException('Dates must be yyyy-MM-dd.');
  }
  if (r.from > r.to)
    throw new BadRequestException('"from" must not be after "to".');
  return r;
}

const between = (r: DateRange) => ({ gte: toDate(r.from), lte: toDate(r.to) });

@Injectable()
export class ReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  /** Finalised bills in the range: totals, by day, by payment mode, margin. */
  async sales(r: DateRange) {
    const bills = await this.prisma.salesInvoice.findMany({
      where: { status: { in: FINAL }, invoiceDate: between(r) },
      include: {
        items: {
          select: {
            qty: true,
            unitsPerPack: true,
            costPrice: true,
            taxableValue: true,
          },
        },
      },
    });
    const cancelled = await this.prisma.salesInvoice.count({
      where: { status: 'Cancelled', invoiceDate: between(r) },
    });

    const byDay = new Map<
      string,
      { date: string; bills: number; total: number }
    >();
    const byMode = new Map<
      string,
      { paymentMode: string; bills: number; total: number }
    >();
    let grand = 0;
    let gst = 0;
    let discount = 0;
    let cost = 0;
    let netSales = 0;
    let due = 0;
    for (const b of bills) {
      const d = isoDate(b.invoiceDate);
      const total = num(b.grandTotal);
      grand += total;
      gst += num(b.gstTotal);
      discount += num(b.itemDiscount) + num(b.billDiscount);
      due += Math.max(0, total - num(b.paidAmount));
      for (const i of b.items) {
        // qty is loose units; cost is per pack
        cost += (i.qty * num(i.costPrice)) / Math.max(1, i.unitsPerPack);
        netSales += num(i.taxableValue);
      }
      netSales -= num(b.billDiscount);
      const day = byDay.get(d) ?? { date: d, bills: 0, total: 0 };
      day.bills += 1;
      day.total = round2(day.total + total);
      byDay.set(d, day);
      const mode = byMode.get(b.paymentMode) ?? {
        paymentMode: b.paymentMode,
        bills: 0,
        total: 0,
      };
      mode.bills += 1;
      mode.total = round2(mode.total + total);
      byMode.set(b.paymentMode, mode);
    }
    const margin = netSales - cost;
    return {
      ...r,
      bills: bills.length,
      cancelledBills: cancelled,
      grandTotal: round2(grand),
      gstTotal: round2(gst),
      discountTotal: round2(discount),
      creditDue: round2(due),
      /** Sales before GST minus cost of the packs sold. */
      grossMargin: round2(margin),
      marginPct: netSales > 0 ? round2((margin / netSales) * 100) : 0,
      byDay: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
      byPaymentMode: [...byMode.values()],
    };
  }

  /** Posted stock-ins in the range, by supplier. */
  async purchases(r: DateRange) {
    const rows = await this.prisma.stockIn.findMany({
      where: { status: 'Posted', receivedDate: between(r) },
      include: { supplier: { select: { name: true } } },
    });
    const bySupplier = new Map<
      number,
      {
        supplierId: number;
        supplierName: string;
        receipts: number;
        total: number;
        paid: number;
      }
    >();
    for (const s of rows) {
      const e = bySupplier.get(s.supplierId) ?? {
        supplierId: s.supplierId,
        supplierName: s.supplier.name,
        receipts: 0,
        total: 0,
        paid: 0,
      };
      e.receipts += 1;
      e.total = round2(e.total + num(s.invoiceTotal));
      e.paid = round2(e.paid + num(s.amountPaid));
      bySupplier.set(s.supplierId, e);
    }
    const sum = (f: (s: (typeof rows)[number]) => number) =>
      round2(rows.reduce((t, s) => t + f(s), 0));
    return {
      ...r,
      receipts: rows.length,
      taxable: sum((s) => num(s.taxable)),
      gst: sum((s) => num(s.gst)),
      invoiceTotal: sum((s) => num(s.invoiceTotal)),
      amountPaid: sum((s) => num(s.amountPaid)),
      bySupplier: [...bySupplier.values()].sort((a, b) => b.total - a.total),
    };
  }

  /** Stock on hand at cost and at MRP, by category. */
  async stockValuation() {
    const batches = await this.prisma.batch.findMany({
      where: { qtyOnHand: { gt: 0 }, state: { not: BATCH_STATE.WRITTEN_OFF } },
      include: {
        packUnit: true,
        medicine: {
          select: {
            subCategory: {
              select: { name: true, parent: { select: { name: true } } },
            },
          },
        },
      },
    });
    const byCat = new Map<
      string,
      { category: string; packs: number; costValue: number; mrpValue: number }
    >();
    let costValue = 0;
    let mrpValue = 0;
    let packs = 0;
    for (const b of batches) {
      const sc = b.medicine.subCategory;
      const cat = sc.parent?.name ?? sc.name;
      // stock is loose units; cost and MRP are per pack
      const c = unitsValue(b.qtyOnHand, num(b.costPrice), b.packUnit);
      const m = unitsValue(b.qtyOnHand, num(b.mrp), b.packUnit);
      const p = b.qtyOnHand / perPack(b.packUnit);
      costValue += c;
      mrpValue += m;
      packs += p;
      const e = byCat.get(cat) ?? {
        category: cat,
        packs: 0,
        costValue: 0,
        mrpValue: 0,
      };
      e.packs = round2(e.packs + p);
      e.costValue = round2(e.costValue + c);
      e.mrpValue = round2(e.mrpValue + m);
      byCat.set(cat, e);
    }
    return {
      asOn: today(),
      batches: batches.length,
      packs: round2(packs),
      costValue: round2(costValue),
      mrpValue: round2(mrpValue),
      byCategory: [...byCat.values()].sort((a, b) => b.costValue - a.costValue),
    };
  }

  /** GST collected on sales vs paid on purchases, by rate. */
  async gst(r: DateRange) {
    const [saleItems, bills, lines] = await Promise.all([
      this.prisma.salesItem.findMany({
        where: { invoice: { status: { in: FINAL }, invoiceDate: between(r) } },
        select: { gstRate: true, taxableValue: true, gstAmount: true },
      }),
      this.prisma.salesInvoice.aggregate({
        where: { status: { in: FINAL }, invoiceDate: between(r) },
        _sum: { gstTotal: true },
      }),
      this.prisma.stockInLine.findMany({
        where: { stockIn: { status: 'Posted', receivedDate: between(r) } },
        include: { batches: { select: { receivedQty: true } } },
      }),
    ]);

    const rates = new Map<
      number,
      {
        gstRate: number;
        outputTaxable: number;
        outputGst: number;
        inputTaxable: number;
        inputGst: number;
      }
    >();
    const row = (rate: number) => {
      const e = rates.get(rate) ?? {
        gstRate: rate,
        outputTaxable: 0,
        outputGst: 0,
        inputTaxable: 0,
        inputGst: 0,
      };
      rates.set(rate, e);
      return e;
    };
    for (const i of saleItems) {
      // prices include GST; each line stores the split
      const e = row(i.gstRate);
      e.outputTaxable += num(i.taxableValue);
      e.outputGst += num(i.gstAmount);
    }
    for (const l of lines) {
      const qty = l.batches.reduce((s, b) => s + b.receivedQty, 0);
      const gross = qty * num(l.purchaseRate);
      const disc = Math.min(
        gross,
        l.discountType === 'Percent'
          ? (gross * num(l.discountValue)) / 100
          : num(l.discountValue),
      );
      const taxable = gross - disc;
      const e = row(l.gstRate);
      e.inputTaxable += taxable;
      e.inputGst += (taxable * l.gstRate) / 100;
    }
    const byRate = [...rates.values()]
      .sort((a, b) => a.gstRate - b.gstRate)
      .map((e) => ({
        gstRate: e.gstRate,
        outputTaxable: round2(e.outputTaxable),
        outputGst: round2(e.outputGst),
        inputTaxable: round2(e.inputTaxable),
        inputGst: round2(e.inputGst),
        netPayable: round2(e.outputGst - e.inputGst),
      }));
    const output = num(bills._sum.gstTotal);
    const input = byRate.reduce((s, e) => s + e.inputGst, 0);
    return {
      ...r,
      outputGst: round2(output),
      inputGst: round2(input),
      netPayable: round2(output - input),
      byRate,
    };
  }

  /** Batches with stock that expire within `days` (default: near-expiry setting), or already have. */
  async expiry(days?: number) {
    const within = days ?? (await this.settings.nearExpiryDays());
    const limit = new Date(toDate(today()).getTime() + within * 86_400_000);
    const batches = await this.prisma.batch.findMany({
      where: {
        qtyOnHand: { gt: 0 },
        state: { not: BATCH_STATE.WRITTEN_OFF },
        expiryDate: { lte: limit },
      },
      include: {
        medicine: { select: { brandName: true, strength: true } },
        supplier: { select: { name: true } },
        packUnit: true,
      },
      orderBy: { expiryDate: 'asc' },
    });
    const rows = batches.map((b) => ({
      batchId: b.id,
      medicineName: [b.medicine.brandName, b.medicine.strength]
        .filter(Boolean)
        .join(' '),
      batchNo: b.batchNo,
      expiryDate: isoDate(b.expiryDate),
      daysToExpiry: daysUntil(b.expiryDate),
      qtyOnHand: b.qtyOnHand,
      packs: toPacks(b.qtyOnHand, b.packUnit),
      qtyLabel: qtyLabel(b.qtyOnHand, b.packUnit),
      costValue: round2(unitsValue(b.qtyOnHand, num(b.costPrice), b.packUnit)),
      supplierName: b.supplier?.name ?? null,
      expired: daysUntil(b.expiryDate) < 0,
    }));
    return {
      asOn: today(),
      withinDays: within,
      expiredValue: round2(
        rows.filter((x) => x.expired).reduce((s, x) => s + x.costValue, 0),
      ),
      nearExpiryValue: round2(
        rows.filter((x) => !x.expired).reduce((s, x) => s + x.costValue, 0),
      ),
      batches: rows,
    };
  }
}
