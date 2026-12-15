import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isoDate, isoDateOrNull, toDate } from '../common/dates';
import { dec, num, round2 } from '../common/money';
import { nextNumber } from '../common/sequence';
import { gstRatesFor } from '../medicine/medicine-gst';
import { PrismaService } from '../prisma/prisma.service';
import { PO_STATUS } from '../purchase-order/purchase-order.dto';
import {
  assertPacks,
  packLabel,
  refreshOrderStatus,
} from '../purchase-order/purchase-order.service';
import {
  MOVEMENT,
  receiveIntoBatch,
  recordMovement,
} from '../stock/stock-ledger';
import { LEDGER, SupplierService } from '../supplier/supplier.service';
import {
  SaveStockInDto,
  STOCK_IN_STATUS,
  StockInLineDto,
  StockInView,
} from './stock-in.dto';
import { perPack } from '../stock/units';

type Tx = Prisma.TransactionClient;

const INCLUDE = {
  supplier: { select: { name: true } },
  purchaseOrder: { select: { poNumber: true } },
  lines: {
    orderBy: { id: 'asc' },
    include: {
      medicine: { select: { brandName: true, strength: true } },
      packUnit: true,
      batches: { orderBy: { id: 'asc' } },
    },
  },
} satisfies Prisma.StockInInclude;
type StockInRow = Prisma.StockInGetPayload<{ include: typeof INCLUDE }>;

const accepted = (b: {
  receivedQty: number;
  freeQty: number;
  rejectedQty: number;
}): number => b.receivedQty + b.freeQty - b.rejectedQty;

/** Line money (BRD 5.3): billed packs × rate − discount, then GST on top. */
export function lineMoney(l: {
  purchaseRate: number;
  discountType: string;
  discountValue: number;
  gstRate: number;
  receivedQty: number;
}) {
  const gross = round2(l.receivedQty * l.purchaseRate);
  const discount = round2(
    Math.min(
      gross,
      l.discountType === 'Percent'
        ? (gross * l.discountValue) / 100
        : l.discountValue,
    ),
  );
  const taxable = round2(gross - discount);
  const gst = round2((taxable * l.gstRate) / 100);
  return { gross, discount, taxable, gst, total: round2(taxable + gst) };
}

@Injectable()
export class StockInService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly suppliers: SupplierService,
  ) {}

  async findAll(filter: {
    status?: string;
    supplierId?: number;
  }): Promise<StockInView[]> {
    const rows = await this.prisma.stockIn.findMany({
      where: { status: filter.status, supplierId: filter.supplierId },
      include: INCLUDE,
      orderBy: { id: 'desc' },
    });
    return rows.map((r) => this.toView(r));
  }

  async findOne(id: number): Promise<StockInView> {
    return this.toView(await this.get(id));
  }

  /** Saves a draft. Drafts change no stock and no ledger. */
  async create(dto: SaveStockInDto): Promise<StockInView> {
    const id = await this.prisma.$transaction(async (tx) => {
      const data = await this.prepare(tx, dto);
      const grnNumber = await nextNumber(tx, 'GRN', dto.receivedDate);
      const row = await tx.stockIn.create({
        data: { ...data.header, grnNumber, lines: { create: data.lines } },
      });
      return row.id;
    });
    return this.findOne(id);
  }

  async update(id: number, dto: SaveStockInDto): Promise<StockInView> {
    await this.assertDraft(id);
    await this.prisma.$transaction(async (tx) => {
      const data = await this.prepare(tx, dto, id);
      await tx.stockInLine.deleteMany({ where: { stockInId: id } });
      await tx.stockIn.update({
        where: { id },
        data: { ...data.header, lines: { create: data.lines } },
      });
    });
    return this.findOne(id);
  }

  /**
   * Posts a draft: adds accepted packs to stock, writes the stock movements
   * and the supplier ledger (purchase, plus payment if paid), and moves the
   * purchase order on. The receipt is locked afterwards.
   */
  async post(id: number): Promise<StockInView> {
    await this.prisma.$transaction(async (tx) => {
      // claim the draft first so two posts of the same receipt can't both run
      const claimed = await tx.stockIn.updateMany({
        where: { id, status: STOCK_IN_STATUS.DRAFT },
        data: { status: STOCK_IN_STATUS.POSTED, postedAt: new Date() },
      });
      if (claimed.count === 0) {
        await this.get(id);
        throw new ConflictException('This stock-in is already posted.');
      }
      const s = await tx.stockIn.findUniqueOrThrow({
        where: { id },
        include: INCLUDE,
      });
      const date = isoDate(s.receivedDate);

      for (const line of s.lines) {
        const money = lineMoney({
          purchaseRate: num(line.purchaseRate),
          discountType: line.discountType,
          discountValue: num(line.discountValue),
          gstRate: line.gstRate,
          receivedQty: line.batches.reduce((t, b) => t + b.receivedQty, 0),
        });
        const billed = line.batches.reduce((t, b) => t + b.receivedQty, 0);
        // cost per pack after discount, spread over billed packs
        const unitCost = billed > 0 ? round2(money.taxable / billed) : 0;

        for (const b of line.batches) {
          // received in packs; stock is kept in loose units
          const qty = accepted(b) * perPack(line.packUnit);
          if (qty <= 0) continue;
          const batchId = await receiveIntoBatch(tx, {
            medicineId: line.medicineId,
            packUnitId: line.packUnitId,
            batchNo: b.batchNo,
            mfgDate: isoDateOrNull(b.mfgDate),
            expiryDate: isoDate(b.expiryDate),
            mrp: num(b.mrp),
            sellingPrice: num(b.sellingPrice),
            unitCost,
            qty,
            barcode: b.barcode,
            rack: b.rack,
            supplierId: s.supplierId,
            grnNumber: s.grnNumber,
          });
          await tx.stockInBatch.update({
            where: { id: b.id },
            data: { batchId },
          });
          await recordMovement(tx, {
            date,
            medicineId: line.medicineId,
            batchId,
            movementType: MOVEMENT.PURCHASE,
            refNo: s.grnNumber,
            inQty: qty,
            unitCost,
            pack: line.packUnit,
          });
        }

        // billing shows the latest MRP of the medicine's first pack
        const firstPack = await tx.medicinePack.findFirst({
          where: { medicineId: line.medicineId },
          orderBy: { id: 'asc' },
        });
        const latest = line.batches.at(-1);
        if (firstPack?.packUnitId === line.packUnitId && latest) {
          await tx.medicine.update({
            where: { id: line.medicineId },
            data: { mrp: latest.mrp },
          });
        }
      }

      await this.suppliers.addEntry(tx, {
        supplierId: s.supplierId,
        date,
        txnType: LEDGER.PURCHASE,
        referenceNo: s.grnNumber,
        credit: num(s.invoiceTotal),
      });
      if (num(s.amountPaid) > 0) {
        await this.suppliers.addEntry(tx, {
          supplierId: s.supplierId,
          date: isoDateOrNull(s.paymentDate) ?? date,
          txnType: LEDGER.PAYMENT,
          referenceNo: s.paymentRef || s.grnNumber,
          debit: num(s.amountPaid),
        });
      }
      if (s.purchaseOrderId) await refreshOrderStatus(tx, s.purchaseOrderId);
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    await this.assertDraft(id);
    await this.prisma.stockIn.delete({ where: { id } });
  }

  private async get(id: number): Promise<StockInRow> {
    const s = await this.prisma.stockIn.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!s) throw new NotFoundException('Stock-in not found.');
    return s;
  }

  private async assertDraft(id: number): Promise<void> {
    const s = await this.get(id);
    if (s.status !== STOCK_IN_STATUS.DRAFT) {
      throw new ConflictException(
        'A posted stock-in is locked and cannot be changed.',
      );
    }
  }

  /** Checks the receipt and works out every total on the server. */
  private async prepare(tx: Tx, dto: SaveStockInDto, excludeId?: number) {
    if (dto.invoiceDate > dto.receivedDate) {
      throw new BadRequestException(
        'Invoice date cannot be after the received date.',
      );
    }
    const supplier = await tx.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) throw new BadRequestException('Supplier not found.');
    if (supplier.status !== 'ACTIVE') {
      throw new BadRequestException('This supplier is inactive.');
    }

    const invoiceNo = dto.invoiceNo.trim();
    const duplicate = await tx.stockIn.findFirst({
      where: {
        supplierId: dto.supplierId,
        invoiceNo: { equals: invoiceNo, mode: 'insensitive' },
        id: excludeId ? { not: excludeId } : undefined,
      },
    });
    if (duplicate) {
      throw new ConflictException(
        `Invoice ${invoiceNo} from this supplier is already entered (${duplicate.grnNumber}).`,
      );
    }

    if (dto.purchaseOrderId) {
      const po = await tx.purchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
      });
      if (!po) throw new BadRequestException('Purchase order not found.');
      if (po.supplierId !== dto.supplierId) {
        throw new BadRequestException(
          'The purchase order is for another supplier.',
        );
      }
      if (po.status !== PO_STATUS.APPROVED && po.status !== PO_STATUS.PARTIAL) {
        throw new BadRequestException(
          `A ${po.status.toLowerCase()} purchase order cannot be received.`,
        );
      }
    }

    await assertPacks(tx, dto.lines);
    const gst = await gstRatesFor(
      tx,
      dto.lines.map((l) => l.medicineId),
      dto.invoiceDate,
    );
    const hsn = await this.hsnCodes(tx, dto.lines);

    let subtotal = 0;
    let lineDiscount = 0;
    let taxable = 0;
    let gstTotal = 0;
    const lines = dto.lines.map((l) => {
      this.checkBatches(l, dto.receivedDate);
      const gstRate = gst.get(l.medicineId) ?? 0;
      const discountType = l.discountType ?? 'Percent';
      const discountValue = l.discountValue ?? 0;
      if (discountType === 'Percent' && discountValue > 100) {
        throw new BadRequestException('Discount cannot be more than 100%.');
      }
      const m = lineMoney({
        purchaseRate: l.purchaseRate,
        discountType,
        discountValue,
        gstRate,
        receivedQty: l.batches.reduce((t, b) => t + b.receivedQty, 0),
      });
      subtotal += m.gross;
      lineDiscount += m.discount;
      taxable += m.taxable;
      gstTotal += m.gst;
      return {
        medicineId: l.medicineId,
        packUnitId: l.packUnitId,
        purchaseRate: dec(l.purchaseRate),
        discountType,
        discountValue: dec(discountValue),
        gstRate,
        hsnCode:
          l.hsnCode?.trim() || hsn.get(`${l.medicineId}:${l.packUnitId}`) || '',
        batches: {
          create: l.batches.map((b) => ({
            batchNo: b.batchNo.trim().toUpperCase(),
            mfgDate: b.mfgDate ? toDate(b.mfgDate) : null,
            expiryDate: toDate(b.expiryDate),
            mrp: dec(b.mrp),
            sellingPrice: dec(b.sellingPrice ?? b.mrp),
            barcode: b.barcode?.trim() || null,
            rack: b.rack?.trim() || null,
            receivedQty: b.receivedQty,
            freeQty: b.freeQty ?? 0,
            rejectedQty: b.rejectedQty ?? 0,
          })),
        },
      };
    });

    const invoiceDiscount = dto.invoiceDiscount ?? 0;
    const additionalCharges = dto.additionalCharges ?? 0;
    const invoiceTotal = round2(
      Math.max(0, taxable + gstTotal + additionalCharges - invoiceDiscount),
    );
    const amountPaid = dto.amountPaid ?? 0;
    if (amountPaid > invoiceTotal) {
      throw new BadRequestException(
        'Amount paid cannot be more than the invoice total.',
      );
    }
    if (amountPaid > 0 && !dto.paymentMode) {
      throw new BadRequestException(
        'Choose a payment mode for the amount paid.',
      );
    }

    return {
      header: {
        supplierId: dto.supplierId,
        purchaseOrderId: dto.purchaseOrderId ?? null,
        invoiceNo,
        invoiceDate: toDate(dto.invoiceDate),
        receivedDate: toDate(dto.receivedDate),
        remarks: dto.remarks?.trim() || null,
        invoiceDiscount: dec(invoiceDiscount),
        additionalCharges: dec(additionalCharges),
        paymentMode: dto.paymentMode ?? null,
        amountPaid: dec(amountPaid),
        paymentDate: dto.paymentDate ? toDate(dto.paymentDate) : null,
        paymentRef: dto.paymentRef?.trim() || null,
        dueDate: dto.dueDate ? toDate(dto.dueDate) : null,
        subtotal: dec(subtotal),
        lineDiscount: dec(lineDiscount),
        taxable: dec(taxable),
        gst: dec(gstTotal),
        invoiceTotal: dec(invoiceTotal),
      },
      lines,
    };
  }

  private checkBatches(l: StockInLineDto, receivedDate: string): void {
    const seen = new Set<string>();
    for (const b of l.batches) {
      const k = `${b.batchNo.trim().toUpperCase()}|${b.expiryDate}|${b.mrp}`;
      if (seen.has(k)) {
        throw new BadRequestException(
          `Batch ${b.batchNo} is entered twice on one line.`,
        );
      }
      seen.add(k);
      if (b.expiryDate <= receivedDate) {
        throw new BadRequestException(
          `Batch ${b.batchNo} has already expired.`,
        );
      }
      if (b.mfgDate && b.mfgDate >= b.expiryDate) {
        throw new BadRequestException(
          `Batch ${b.batchNo}: manufacture date must be before expiry.`,
        );
      }
      if (b.mfgDate && b.mfgDate > receivedDate) {
        throw new BadRequestException(
          `Batch ${b.batchNo}: manufacture date is in the future.`,
        );
      }
      if ((b.sellingPrice ?? b.mrp) > b.mrp) {
        throw new BadRequestException(
          `Batch ${b.batchNo}: selling price cannot be above MRP.`,
        );
      }
      if (accepted({ freeQty: 0, rejectedQty: 0, ...b }) < 0) {
        throw new BadRequestException(
          `Batch ${b.batchNo}: rejected packs exceed received + free packs.`,
        );
      }
      if (b.receivedQty + (b.freeQty ?? 0) === 0) {
        throw new BadRequestException(
          `Batch ${b.batchNo}: enter the packs received.`,
        );
      }
    }
  }

  private async hsnCodes(
    tx: Tx,
    lines: StockInLineDto[],
  ): Promise<Map<string, string>> {
    const packs = await tx.medicinePack.findMany({
      where: { medicineId: { in: lines.map((l) => l.medicineId) } },
      select: { medicineId: true, packUnitId: true, hsnCode: true },
    });
    return new Map(
      packs.map((p) => [`${p.medicineId}:${p.packUnitId}`, p.hsnCode]),
    );
  }

  private toView(s: StockInRow): StockInView {
    const invoiceTotal = num(s.invoiceTotal);
    const amountPaid = num(s.amountPaid);
    const balanceDue = round2(invoiceTotal - amountPaid);
    return {
      id: s.id,
      grnNumber: s.grnNumber,
      supplierId: s.supplierId,
      supplierName: s.supplier.name,
      purchaseOrderId: s.purchaseOrderId,
      poNumber: s.purchaseOrder?.poNumber ?? null,
      invoiceNo: s.invoiceNo,
      invoiceDate: isoDate(s.invoiceDate),
      receivedDate: isoDate(s.receivedDate),
      remarks: s.remarks,
      status: s.status,
      paymentMode: s.paymentMode,
      paymentDate: isoDateOrNull(s.paymentDate),
      paymentRef: s.paymentRef,
      dueDate: isoDateOrNull(s.dueDate),
      subtotal: num(s.subtotal),
      lineDiscount: num(s.lineDiscount),
      invoiceDiscount: num(s.invoiceDiscount),
      taxable: num(s.taxable),
      gst: num(s.gst),
      additionalCharges: num(s.additionalCharges),
      invoiceTotal,
      amountPaid,
      balanceDue,
      paymentStatus:
        amountPaid <= 0
          ? 'Unpaid'
          : balanceDue <= 0
            ? 'Paid'
            : 'Partially Paid',
      postedAt: s.postedAt?.toISOString() ?? null,
      lines: s.lines.map((l) => {
        const m = lineMoney({
          purchaseRate: num(l.purchaseRate),
          discountType: l.discountType,
          discountValue: num(l.discountValue),
          gstRate: l.gstRate,
          receivedQty: l.batches.reduce((t, b) => t + b.receivedQty, 0),
        });
        return {
          id: l.id,
          medicineId: l.medicineId,
          medicineName: [l.medicine.brandName, l.medicine.strength]
            .filter(Boolean)
            .join(' '),
          packUnitId: l.packUnitId,
          packLabel: packLabel(l.packUnit),
          purchaseRate: num(l.purchaseRate),
          discountType: l.discountType,
          discountValue: num(l.discountValue),
          gstRate: l.gstRate,
          hsnCode: l.hsnCode,
          ...m,
          batches: l.batches.map((b) => ({
            id: b.id,
            batchNo: b.batchNo,
            mfgDate: isoDateOrNull(b.mfgDate),
            expiryDate: isoDate(b.expiryDate),
            mrp: num(b.mrp),
            sellingPrice: num(b.sellingPrice),
            barcode: b.barcode,
            rack: b.rack,
            receivedQty: b.receivedQty,
            freeQty: b.freeQty,
            rejectedQty: b.rejectedQty,
            acceptedQty: accepted(b),
            batchId: b.batchId,
          })),
        };
      }),
    };
  }
}
