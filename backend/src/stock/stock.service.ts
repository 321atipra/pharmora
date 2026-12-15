import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { daysUntil, isoDate, isoDateOrNull, today } from '../common/dates';
import { num, round2 } from '../common/money';
import { PrismaService } from '../prisma/prisma.service';
import { packLabel } from '../purchase-order/purchase-order.service';
import { SettingsService } from '../settings/settings.service';
import { LEDGER, SupplierService } from '../supplier/supplier.service';
import {
  BATCH_STATE,
  batchStatus,
  BatchStatus,
  isSellable,
  MOVEMENT,
  receiveIntoBatch,
  recordMovement,
  takeStock,
} from './stock-ledger';
import {
  BatchView,
  MovementView,
  OpeningStockDto,
  PurchaseReturnDto,
  StockAdjustmentDto,
  StockSummaryView,
} from './stock.dto';

const BATCH_INCLUDE = {
  medicine: { select: { brandName: true, strength: true } },
  packUnit: true,
  supplier: { select: { name: true } },
} satisfies Prisma.BatchInclude;
type BatchRow = Prisma.BatchGetPayload<{ include: typeof BATCH_INCLUDE }>;

const medName = (m: { brandName: string; strength: string | null }): string =>
  [m.brandName, m.strength].filter(Boolean).join(' ');

@Injectable()
export class StockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly suppliers: SupplierService,
  ) {}

  /** One row per medicine: what can be sold, and whether to reorder. */
  async summary(): Promise<StockSummaryView[]> {
    const meds = await this.prisma.medicine.findMany({
      orderBy: { brandName: 'asc' },
      include: {
        subCategory: {
          select: { name: true, parent: { select: { name: true } } },
        },
        batches: { where: { qtyOnHand: { gt: 0 } } },
      },
    });
    return meds.map((m) => {
      const sellable = m.batches.filter(isSellable);
      const available = sellable.reduce((s, b) => s + b.qtyOnHand, 0);
      const nearest = sellable
        .map((b) => isoDate(b.expiryDate))
        .sort((a, b) => a.localeCompare(b))[0];
      const value = m.batches.reduce(
        (s, b) => s + b.qtyOnHand * num(b.costPrice),
        0,
      );
      let stockLevel: StockSummaryView['stockLevel'] = 'In Stock';
      if (available === 0) stockLevel = 'Out of Stock';
      else if (available <= m.reorderLevel) stockLevel = 'Low Stock';
      return {
        medicineId: m.id,
        code: m.code,
        medicineName: medName(m),
        categoryName: m.subCategory.parent?.name ?? m.subCategory.name,
        rackLocation: m.rackLocation,
        availableQty: available,
        reorderLevel: m.reorderLevel,
        batchCount: m.batches.length,
        nearestExpiry: nearest ?? null,
        stockValue: round2(value),
        stockLevel,
      };
    });
  }

  async batches(filter: {
    medicineId?: number;
    status?: BatchStatus;
    includeEmpty?: boolean;
  }): Promise<BatchView[]> {
    const rows = await this.prisma.batch.findMany({
      where: {
        medicineId: filter.medicineId,
        qtyOnHand: filter.includeEmpty ? undefined : { gt: 0 },
      },
      include: BATCH_INCLUDE,
      orderBy: [{ expiryDate: 'asc' }, { id: 'asc' }],
    });
    const days = await this.settings.nearExpiryDays();
    const views = rows.map((b) => this.toBatchView(b, days));
    return filter.status
      ? views.filter((v) => v.status === filter.status)
      : views;
  }

  async batch(id: number): Promise<BatchView> {
    return this.toBatchView(
      await this.getBatch(id),
      await this.settings.nearExpiryDays(),
    );
  }

  /** Stock ledger, oldest first, with the batch balance after each row. */
  async movements(filter: {
    medicineId?: number;
    batchId?: number;
    from?: string;
    to?: string;
  }): Promise<MovementView[]> {
    const rows = await this.prisma.stockMovement.findMany({
      where: {
        medicineId: filter.medicineId,
        batchId: filter.batchId,
      },
      include: {
        medicine: { select: { brandName: true, strength: true } },
        batch: { select: { batchNo: true } },
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
    // balances are worked out over the whole history, then the date range is applied
    const balance = new Map<number, number>();
    const views = rows.map((r) => {
      const next = (balance.get(r.batchId) ?? 0) + r.inQty - r.outQty;
      balance.set(r.batchId, next);
      return {
        id: r.id,
        date: isoDate(r.date),
        medicineId: r.medicineId,
        medicineName: medName(r.medicine),
        batchId: r.batchId,
        batchNo: r.batch.batchNo,
        movementType: r.movementType,
        refNo: r.refNo,
        inQty: r.inQty,
        outQty: r.outQty,
        balance: next,
        value: num(r.value),
        note: r.note,
      };
    });
    return views.filter(
      (v) =>
        (!filter.from || v.date >= filter.from) &&
        (!filter.to || v.date <= filter.to),
    );
  }

  async block(id: number, reason: string): Promise<BatchView> {
    const b = await this.getBatch(id);
    if (b.state !== BATCH_STATE.ACTIVE) {
      throw new ConflictException(
        `A ${b.state.toLowerCase()} batch cannot be blocked.`,
      );
    }
    await this.prisma.batch.update({
      where: { id },
      data: { state: BATCH_STATE.BLOCKED, blockReason: reason.trim() },
    });
    return this.batch(id);
  }

  async unblock(id: number): Promise<BatchView> {
    const b = await this.getBatch(id);
    if (b.state !== BATCH_STATE.BLOCKED) {
      throw new ConflictException('Only a blocked batch can be unblocked.');
    }
    await this.prisma.batch.update({
      where: { id },
      data: { state: BATCH_STATE.ACTIVE, blockReason: null },
    });
    return this.batch(id);
  }

  /** Takes all remaining packs out (damaged, expired) and closes the batch. */
  async writeOff(id: number, reason: string): Promise<BatchView> {
    await this.prisma.$transaction(async (tx) => {
      const b = await tx.batch.findUnique({ where: { id } });
      if (!b) throw new NotFoundException('Batch not found.');
      if (b.state === BATCH_STATE.WRITTEN_OFF) {
        throw new ConflictException('This batch is already written off.');
      }
      if (b.qtyOnHand > 0) {
        await takeStock(tx, id, b.qtyOnHand, b.batchNo);
        await recordMovement(tx, {
          date: today(),
          medicineId: b.medicineId,
          batchId: id,
          movementType: MOVEMENT.WRITE_OFF,
          refNo: `WO-${id}`,
          outQty: b.qtyOnHand,
          unitCost: num(b.costPrice),
          note: reason.trim(),
        });
      }
      await tx.batch.update({
        where: { id },
        data: { state: BATCH_STATE.WRITTEN_OFF, blockReason: reason.trim() },
      });
    });
    return this.batch(id);
  }

  /** Sends packs back to the supplier; lowers what we owe them at cost. */
  async returnToSupplier(
    id: number,
    dto: PurchaseReturnDto,
  ): Promise<BatchView> {
    const date = dto.date ?? today();
    if (date > today())
      throw new BadRequestException('Return date cannot be in the future.');
    await this.prisma.$transaction(async (tx) => {
      const b = await tx.batch.findUnique({ where: { id } });
      if (!b) throw new NotFoundException('Batch not found.');
      if (!b.supplierId) {
        throw new BadRequestException(
          'This batch has no supplier to return it to.',
        );
      }
      await takeStock(tx, id, dto.qty, b.batchNo);
      const cost = num(b.costPrice);
      const refNo = `PR-${id}-${Date.now().toString(36).toUpperCase()}`;
      await recordMovement(tx, {
        date,
        medicineId: b.medicineId,
        batchId: id,
        movementType: MOVEMENT.PURCHASE_RETURN,
        refNo,
        outQty: dto.qty,
        unitCost: cost,
        note: dto.reason.trim(),
      });
      await this.suppliers.addEntry(tx, {
        supplierId: b.supplierId,
        date,
        txnType: LEDGER.PURCHASE_RETURN,
        referenceNo: refNo,
        debit: round2(dto.qty * cost),
      });
    });
    return this.batch(id);
  }

  /** Physical count: sets the batch to what is on the shelf. */
  async adjust(dto: StockAdjustmentDto): Promise<BatchView> {
    await this.prisma.$transaction(async (tx) => {
      const b = await tx.batch.findUnique({ where: { id: dto.batchId } });
      if (!b) throw new NotFoundException('Batch not found.');
      if (b.state === BATCH_STATE.WRITTEN_OFF) {
        throw new ConflictException('A written-off batch cannot be adjusted.');
      }
      const diff = dto.countedQty - b.qtyOnHand;
      if (diff === 0)
        throw new BadRequestException(
          'The count matches the stock; nothing to adjust.',
        );
      // only applies if nobody sold from the batch since it was read
      const res = await tx.batch.updateMany({
        where: { id: b.id, qtyOnHand: b.qtyOnHand },
        data: { qtyOnHand: dto.countedQty },
      });
      if (res.count === 0) {
        throw new ConflictException(
          'The stock changed while counting; please count again.',
        );
      }
      await recordMovement(tx, {
        date: today(),
        medicineId: b.medicineId,
        batchId: b.id,
        movementType: MOVEMENT.ADJUSTMENT,
        refNo: `ADJ-${b.id}-${Date.now().toString(36).toUpperCase()}`,
        inQty: diff > 0 ? diff : 0,
        outQty: diff < 0 ? -diff : 0,
        unitCost: num(b.costPrice),
        note: dto.reason.trim(),
      });
    });
    return this.batch(dto.batchId);
  }

  async opening(dto: OpeningStockDto): Promise<BatchView> {
    if (dto.expiryDate <= today())
      throw new BadRequestException('This batch has already expired.');
    if ((dto.sellingPrice ?? dto.mrp) > dto.mrp) {
      throw new BadRequestException('Selling price cannot be above MRP.');
    }
    const pack = await this.prisma.medicinePack.findFirst({
      where: { medicineId: dto.medicineId, packUnitId: dto.packUnitId },
      include: { medicine: true },
    });
    if (!pack)
      throw new BadRequestException(
        'The medicine is not set up with this pack.',
      );

    const id = await this.prisma.$transaction(async (tx) => {
      const batchId = await receiveIntoBatch(tx, {
        medicineId: dto.medicineId,
        packUnitId: dto.packUnitId,
        batchNo: dto.batchNo,
        mfgDate: dto.mfgDate ?? null,
        expiryDate: dto.expiryDate,
        mrp: dto.mrp,
        sellingPrice: dto.sellingPrice ?? dto.mrp,
        unitCost: dto.costPrice,
        qty: dto.qty,
        barcode: null,
        rack: dto.rack?.trim() || pack.medicine.rackLocation,
        supplierId: null,
        grnNumber: 'OPENING',
      });
      await recordMovement(tx, {
        date: today(),
        medicineId: dto.medicineId,
        batchId,
        movementType: MOVEMENT.OPENING,
        refNo: 'OPENING',
        inQty: dto.qty,
        unitCost: dto.costPrice,
      });
      return batchId;
    });
    return this.batch(id);
  }

  private async getBatch(id: number): Promise<BatchRow> {
    const b = await this.prisma.batch.findUnique({
      where: { id },
      include: BATCH_INCLUDE,
    });
    if (!b) throw new NotFoundException('Batch not found.');
    return b;
  }

  private toBatchView(b: BatchRow, nearExpiryDays: number): BatchView {
    return {
      id: b.id,
      medicineId: b.medicineId,
      medicineName: medName(b.medicine),
      packUnitId: b.packUnitId,
      packLabel: packLabel(b.packUnit),
      batchNo: b.batchNo,
      mfgDate: isoDateOrNull(b.mfgDate),
      expiryDate: isoDate(b.expiryDate),
      daysToExpiry: daysUntil(b.expiryDate),
      mrp: num(b.mrp),
      sellingPrice: num(b.sellingPrice),
      costPrice: num(b.costPrice),
      qtyOnHand: b.qtyOnHand,
      stockValue: round2(b.qtyOnHand * num(b.costPrice)),
      barcode: b.barcode,
      rack: b.rack,
      supplierId: b.supplierId,
      supplierName: b.supplier?.name ?? null,
      grnNumber: b.grnNumber,
      status: batchStatus(b, nearExpiryDays),
      blockReason: b.blockReason,
    };
  }
}
