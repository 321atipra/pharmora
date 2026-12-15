import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { daysUntil, isoDate, toDate, today } from '../common/dates';
import { dec, num, round2 } from '../common/money';
import { nextNumber } from '../common/sequence';
import { CustomerService } from '../customer/customer.service';
import { gstRatesFor } from '../medicine/medicine-gst';
import { PrismaService } from '../prisma/prisma.service';
import { packLabel } from '../purchase-order/purchase-order.service';
import { SettingsService } from '../settings/settings.service';
import {
  isSellable,
  MOVEMENT,
  putStock,
  recordMovement,
  takeStock,
} from '../stock/stock-ledger';
import { perPack, qtyLabel, saleUnit, unitFields } from '../stock/units';
import {
  SALE_STATUS,
  SaleView,
  SaveSaleDto,
  SellableBatchView,
} from './sales.dto';

type Tx = Prisma.TransactionClient;

const INCLUDE = {
  customer: { select: { phone: true } },
  doctor: { select: { name: true } },
  items: {
    orderBy: { id: 'asc' },
    include: {
      medicine: {
        select: {
          brandName: true,
          strength: true,
          scheduleType: true,
          packs: { select: { packUnitId: true, hsnCode: true } },
        },
      },
      batch: {
        select: {
          batchNo: true,
          expiryDate: true,
          packUnitId: true,
          packUnit: true,
        },
      },
    },
  },
} satisfies Prisma.SalesInvoiceInclude;
type SaleRow = Prisma.SalesInvoiceGetPayload<{ include: typeof INCLUDE }>;

const FINAL: string[] = [SALE_STATUS.PAID, SALE_STATUS.CREDIT];
const RX_SCHEDULES = ['H', 'H1', 'X'];

/**
 * Bill money, same formula as the billing screen. Prices include GST:
 * a line is units × (price per pack ÷ units per pack), less its discount;
 * the GST inside it is worked out backwards for the tax summary. The bill
 * discount comes off the total, and the total is rounded to the rupee.
 */
export function billMoney(
  items: {
    qty: number;
    unitsPerPack: number;
    rate: number;
    discountPct: number;
    gstRate: number;
  }[],
  billDiscount: number,
) {
  let subTotal = 0;
  let itemDiscount = 0;
  let gstTotal = 0;
  let taxableTotal = 0;
  const lines = items.map((i) => {
    const gross = round2((i.qty * i.rate) / Math.max(1, i.unitsPerPack));
    const discount = round2((gross * i.discountPct) / 100);
    const total = round2(gross - discount);
    const taxable = round2(total / (1 + i.gstRate / 100));
    const gst = round2(total - taxable);
    subTotal += gross;
    itemDiscount += discount;
    gstTotal += gst;
    taxableTotal += taxable;
    return { total, taxable, gst };
  });
  const raw = Math.max(0, round2(subTotal - itemDiscount - billDiscount));
  const grandTotal = Math.round(raw);
  return {
    lines,
    subTotal: round2(subTotal),
    itemDiscount: round2(itemDiscount),
    taxableTotal: round2(taxableTotal),
    gstTotal: round2(gstTotal),
    roundOff: round2(grandTotal - raw),
    grandTotal,
  };
}

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly customers: CustomerService,
  ) {}

  async findAll(filter: {
    status?: string;
    from?: string;
    to?: string;
    customerId?: number;
  }): Promise<SaleView[]> {
    const rows = await this.prisma.salesInvoice.findMany({
      where: {
        status: filter.status,
        customerId: filter.customerId,
        invoiceDate: {
          gte: filter.from ? toDate(filter.from) : undefined,
          lte: filter.to ? toDate(filter.to) : undefined,
        },
      },
      include: INCLUDE,
      orderBy: { id: 'desc' },
    });
    return rows.map((r) => this.toView(r));
  }

  async findOne(id: number): Promise<SaleView> {
    return this.toView(await this.get(id));
  }

  /** Batches that can be sold, earliest expiry first (FEFO). */
  async sellableBatches(
    medicineId: number,
    packUnitId?: number,
  ): Promise<SellableBatchView[]> {
    const [rows, nearDays] = await Promise.all([
      this.prisma.batch.findMany({
        where: { medicineId, packUnitId, qtyOnHand: { gt: 0 } },
        include: { packUnit: true },
        orderBy: [{ expiryDate: 'asc' }, { id: 'asc' }],
      }),
      this.settings.nearExpiryDays(),
    ]);
    return rows.filter(isSellable).map((b) => ({
      batchId: b.id,
      batchNo: b.batchNo,
      expiryDate: isoDate(b.expiryDate),
      availableQty: b.qtyOnHand,
      ...unitFields(b.qtyOnHand, b.packUnit),
      mrp: num(b.mrp),
      sellingPrice: num(b.sellingPrice),
      unitPrice: round2(num(b.sellingPrice) / perPack(b.packUnit)),
      packUnitId: b.packUnitId,
      packLabel: packLabel(b.packUnit),
      nearExpiry: daysUntil(b.expiryDate) <= nearDays,
    }));
  }

  /** Holds a bill, or finalises it as Paid / Credit (stock is taken off then). */
  async create(dto: SaveSaleDto): Promise<SaleView> {
    const id = await this.prisma.$transaction(async (tx) => {
      const data = await this.prepare(tx, dto);
      const row = await tx.salesInvoice.create({
        data: { ...data.header, items: { create: data.items } },
      });
      if (FINAL.includes(dto.status)) await this.finalise(tx, row.id);
      return row.id;
    });
    return this.findOne(id);
  }

  /** Changes a held bill; send Paid / Credit to finalise it. */
  async update(id: number, dto: SaveSaleDto): Promise<SaleView> {
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.salesInvoice.updateMany({
        where: { id, status: SALE_STATUS.HELD },
        data: { updatedAt: new Date() },
      });
      if (claimed.count === 0) {
        await this.get(id);
        throw new ConflictException('Only a held bill can be changed.');
      }
      const data = await this.prepare(tx, dto);
      await tx.salesItem.deleteMany({ where: { invoiceId: id } });
      await tx.salesInvoice.update({
        where: { id },
        data: { ...data.header, items: { create: data.items } },
      });
      if (FINAL.includes(dto.status)) await this.finalise(tx, id);
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const s = await this.get(id);
    if (s.status !== SALE_STATUS.HELD) {
      throw new ConflictException(
        'Only a held bill can be deleted; cancel a finalised bill instead.',
      );
    }
    await this.prisma.salesInvoice.delete({ where: { id } });
  }

  /** Cancels a finalised bill and puts the units back on their batches. */
  async cancel(id: number, reason: string): Promise<SaleView> {
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.salesInvoice.updateMany({
        where: { id, status: { in: FINAL } },
        data: { status: SALE_STATUS.CANCELLED, cancelReason: reason.trim() },
      });
      if (claimed.count === 0) {
        const s = await this.get(id);
        throw new ConflictException(
          s.status === SALE_STATUS.HELD
            ? 'A held bill is deleted, not cancelled.'
            : 'This bill is already cancelled.',
        );
      }
      const s = await tx.salesInvoice.findUniqueOrThrow({
        where: { id },
        include: {
          items: { include: { batch: { include: { packUnit: true } } } },
        },
      });
      for (const item of s.items) {
        await putStock(tx, item.batchId, item.qty);
        await recordMovement(tx, {
          date: today(),
          medicineId: item.medicineId,
          batchId: item.batchId,
          movementType: MOVEMENT.SALES_RETURN,
          refNo: s.invoiceNumber ?? `BILL-${id}`,
          inQty: item.qty,
          unitCost: num(item.costPrice),
          pack: item.batch.packUnit,
          note: `Cancelled: ${reason.trim()}`,
        });
      }
    });
    return this.findOne(id);
  }

  private async get(id: number): Promise<SaleRow> {
    const s = await this.prisma.salesInvoice.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!s) throw new NotFoundException('Bill not found.');
    return s;
  }

  /** Gives the invoice number and takes the units off their batches. */
  private async finalise(tx: Tx, id: number): Promise<void> {
    const s = await tx.salesInvoice.findUniqueOrThrow({
      where: { id },
      include: {
        items: { include: { batch: { include: { packUnit: true } } } },
      },
    });
    const invoiceNumber = await nextNumber(
      tx,
      await this.settings.invoicePrefix(),
      isoDate(s.invoiceDate),
    );
    await tx.salesInvoice.update({ where: { id }, data: { invoiceNumber } });
    for (const item of s.items) {
      if (!isSellable(item.batch)) {
        throw new ConflictException(
          `Batch ${item.batch.batchNo} can no longer be sold.`,
        );
      }
      await takeStock(tx, item.batchId, item.qty, item.batch.batchNo);
      await recordMovement(tx, {
        date: isoDate(s.invoiceDate),
        medicineId: item.medicineId,
        batchId: item.batchId,
        movementType: MOVEMENT.SALE,
        refNo: invoiceNumber,
        outQty: item.qty,
        unitCost: num(item.costPrice),
        pack: item.batch.packUnit,
      });
    }
  }

  /** Checks the bill and works out every amount on the server. */
  private async prepare(tx: Tx, dto: SaveSaleDto) {
    const date = dto.invoiceDate ?? today();
    if (date > today())
      throw new BadRequestException('Bill date cannot be in the future.');
    const final = FINAL.includes(dto.status);

    const batchIds = dto.items.map((i) => i.batchId);
    if (new Set(batchIds).size !== batchIds.length) {
      throw new BadRequestException(
        'The same batch appears twice; change the quantity instead.',
      );
    }
    const batches = await tx.batch.findMany({
      where: { id: { in: batchIds } },
      include: { medicine: true, packUnit: true },
    });
    const byId = new Map(batches.map((b) => [b.id, b]));
    for (const it of dto.items) {
      const b = byId.get(it.batchId);
      if (!b) throw new BadRequestException(`Batch ${it.batchId} not found.`);
      if (b.medicine.status !== 'ACTIVE') {
        throw new BadRequestException(`${b.medicine.brandName} is inactive.`);
      }
      if (!isSellable(b)) {
        throw new BadRequestException(
          `Batch ${b.batchNo} of ${b.medicine.brandName} is expired, blocked or empty.`,
        );
      }
      if (it.qty > b.qtyOnHand) {
        throw new BadRequestException(
          `Only ${qtyLabel(b.qtyOnHand, b.packUnit)} of ${b.medicine.brandName} (batch ${b.batchNo}) are in stock.`,
        );
      }
    }

    // prescription medicines need a doctor and an Rx number
    const needsRx = batches.filter(
      (b) =>
        RX_SCHEDULES.includes(b.medicine.scheduleType) ||
        b.medicine.prescriptionRequired,
    );
    if (needsRx.length && final && (!dto.doctorId || !dto.prescriptionNo)) {
      throw new BadRequestException(
        `${needsRx.map((b) => b.medicine.brandName).join(', ')} need a doctor and prescription number.`,
      );
    }
    if (dto.doctorId) {
      const doctor = await tx.doctor.findUnique({
        where: { id: dto.doctorId },
      });
      if (!doctor) throw new BadRequestException('Doctor not found.');
      if (doctor.status !== 'ACTIVE')
        throw new BadRequestException('This doctor is inactive.');
    }

    let customerName = dto.customerName?.trim() || 'Walk-in Customer';
    let customerType: string | null = null;
    let creditLimit = 0;
    if (dto.customerId) {
      const c = await tx.customer.findUnique({ where: { id: dto.customerId } });
      if (!c) throw new BadRequestException('Customer not found.');
      if (c.status !== 'ACTIVE')
        throw new BadRequestException('This customer is inactive.');
      customerName = c.name;
      customerType = c.customerType;
      creditLimit = num(c.creditLimit);
    }

    const gst = await gstRatesFor(
      tx,
      batches.map((b) => b.medicineId),
      date,
    );
    const priced = dto.items.map((it) => {
      const b = byId.get(it.batchId)!;
      return {
        it,
        b,
        rate: num(b.sellingPrice),
        unitsPerPack: perPack(b.packUnit),
        discountPct: it.discountPct ?? 0,
        gstRate: gst.get(b.medicineId) ?? 0,
      };
    });
    const billDiscount = dto.billDiscount ?? 0;
    const money = billMoney(
      priced.map((p) => ({
        qty: p.it.qty,
        unitsPerPack: p.unitsPerPack,
        rate: p.rate,
        discountPct: p.discountPct,
        gstRate: p.gstRate,
      })),
      billDiscount,
    );

    let paidAmount = 0;
    if (dto.status === SALE_STATUS.PAID) {
      if (dto.paymentMode === 'Credit') {
        throw new BadRequestException('A paid bill needs Cash, Card or UPI.');
      }
      paidAmount = money.grandTotal;
    } else if (dto.status === SALE_STATUS.CREDIT) {
      if (!dto.customerId || customerType !== 'Credit') {
        throw new BadRequestException(
          'Credit bills are only for credit customers.',
        );
      }
      paidAmount = dto.paidAmount ?? 0;
      if (paidAmount >= money.grandTotal) {
        throw new BadRequestException(
          'The bill is fully paid; save it as Paid.',
        );
      }
      const owed = await this.customers.outstanding(dto.customerId, tx);
      const after = round2(owed + money.grandTotal - paidAmount);
      if (after > creditLimit) {
        throw new BadRequestException(
          `Credit limit ₹${creditLimit} would be crossed (owed ₹${owed}, this bill ₹${round2(money.grandTotal - paidAmount)}).`,
        );
      }
    }

    return {
      header: {
        invoiceDate: toDate(date),
        customerId: dto.customerId ?? null,
        customerName,
        doctorId: dto.doctorId ?? null,
        prescriptionNo: dto.prescriptionNo?.trim() || null,
        paymentMode:
          dto.status === SALE_STATUS.CREDIT ? 'Credit' : dto.paymentMode,
        paidAmount: dec(paidAmount),
        // a final bill's status is set here; finalise() then takes the stock
        status: dto.status,
        subTotal: dec(money.subTotal),
        itemDiscount: dec(money.itemDiscount),
        billDiscount: dec(billDiscount),
        taxableTotal: dec(money.taxableTotal),
        gstTotal: dec(money.gstTotal),
        roundOff: dec(money.roundOff),
        grandTotal: dec(money.grandTotal),
      },
      items: priced.map((p, idx) => ({
        medicineId: p.b.medicineId,
        batchId: p.b.id,
        qty: p.it.qty,
        unitsPerPack: p.unitsPerPack,
        rate: dec(p.rate),
        mrp: p.b.mrp,
        discountPct: dec(p.discountPct),
        gstRate: p.gstRate,
        lineTotal: dec(money.lines[idx].total),
        taxableValue: dec(money.lines[idx].taxable),
        gstAmount: dec(money.lines[idx].gst),
        costPrice: p.b.costPrice,
      })),
    };
  }

  private toView(s: SaleRow): SaleView {
    const grandTotal = num(s.grandTotal);
    // tax summary per GST rate; CGST and SGST are half each
    const byRate = new Map<number, { taxable: number; gst: number }>();
    for (const i of s.items) {
      const r = byRate.get(i.gstRate) ?? { taxable: 0, gst: 0 };
      r.taxable += num(i.taxableValue);
      r.gst += num(i.gstAmount);
      byRate.set(i.gstRate, r);
    }
    const gstSummary = [...byRate.entries()]
      .sort(([a], [b]) => a - b)
      .map(([gstRate, r]) => {
        const cgst = round2(r.gst / 2);
        return {
          gstRate,
          taxable: round2(r.taxable),
          cgst,
          sgst: round2(r.gst - cgst),
        };
      });
    const paidAmount = num(s.paidAmount);
    return {
      id: s.id,
      invoiceNumber: s.invoiceNumber,
      invoiceDate: isoDate(s.invoiceDate),
      createdAt: s.createdAt.toISOString(),
      customerId: s.customerId,
      customerName: s.customerName,
      customerPhone: s.customer?.phone ?? null,
      doctorId: s.doctorId,
      doctorName: s.doctor?.name ?? null,
      prescriptionNo: s.prescriptionNo,
      paymentMode: s.paymentMode,
      paidAmount,
      balanceDue: FINAL.includes(s.status)
        ? round2(Math.max(0, grandTotal - paidAmount))
        : 0,
      status: s.status,
      subTotal: num(s.subTotal),
      itemDiscount: num(s.itemDiscount),
      billDiscount: num(s.billDiscount),
      taxableTotal: num(s.taxableTotal),
      gstTotal: num(s.gstTotal),
      gstSummary,
      roundOff: num(s.roundOff),
      grandTotal,
      cancelReason: s.cancelReason,
      items: s.items.map((i) => ({
        id: i.id,
        medicineId: i.medicineId,
        medicineName: [i.medicine.brandName, i.medicine.strength]
          .filter(Boolean)
          .join(' '),
        scheduleType: i.medicine.scheduleType,
        batchId: i.batchId,
        batchNo: i.batch.batchNo,
        expiryDate: isoDate(i.batch.expiryDate),
        packLabel: packLabel(i.batch.packUnit),
        packType: i.batch.packUnit.packType,
        saleUnit: saleUnit(i.batch.packUnit),
        hsnCode:
          i.medicine.packs.find((p) => p.packUnitId === i.batch.packUnitId)
            ?.hsnCode ?? null,
        qty: i.qty,
        unitsPerPack: i.unitsPerPack,
        // the pack size stored with the line, in case the pack changes later
        qtyLabel: qtyLabel(i.qty, {
          ...i.batch.packUnit,
          quantity: i.unitsPerPack,
        }),
        rate: num(i.rate),
        mrp: num(i.mrp),
        discountPct: num(i.discountPct),
        gstRate: i.gstRate,
        lineTotal: num(i.lineTotal),
        taxableValue: num(i.taxableValue),
        gstAmount: num(i.gstAmount),
      })),
    };
  }
}
