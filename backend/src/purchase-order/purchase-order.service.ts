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
import {
  PO_STATUS,
  PurchaseOrderView,
  SavePurchaseOrderDto,
} from './purchase-order.dto';

type Tx = Prisma.TransactionClient;

const INCLUDE = {
  supplier: { select: { name: true } },
  items: {
    orderBy: { id: 'asc' },
    include: {
      medicine: { select: { brandName: true, strength: true } },
      packUnit: true,
    },
  },
} satisfies Prisma.PurchaseOrderInclude;
type PoRow = Prisma.PurchaseOrderGetPayload<{ include: typeof INCLUDE }>;

export const packLabel = (p: {
  packType: string;
  quantity: number;
  baseUnit: string;
}): string => `${p.packType} of ${p.quantity} ${p.baseUnit}`;

const key = (medicineId: number, packUnitId: number): string =>
  `${medicineId}:${packUnitId}`;

@Injectable()
export class PurchaseOrderService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(status?: string): Promise<PurchaseOrderView[]> {
    const rows = await this.prisma.purchaseOrder.findMany({
      where: status ? { status } : undefined,
      include: INCLUDE,
      orderBy: { id: 'desc' },
    });
    const received = await receivedByOrder(
      this.prisma,
      rows.map((r) => r.id),
    );
    return rows.map((r) => this.toView(r, received.get(r.id)));
  }

  async findOne(id: number): Promise<PurchaseOrderView> {
    const row = await this.get(id);
    const received = await receivedByOrder(this.prisma, [id]);
    return this.toView(row, received.get(id));
  }

  async create(dto: SavePurchaseOrderDto): Promise<PurchaseOrderView> {
    const id = await this.prisma.$transaction(async (tx) => {
      const data = await this.prepare(tx, dto);
      const poNumber = await nextNumber(tx, 'PO', dto.orderDate);
      const po = await tx.purchaseOrder.create({
        data: { ...data.header, poNumber, items: { create: data.items } },
      });
      return po.id;
    });
    return this.findOne(id);
  }

  async update(
    id: number,
    dto: SavePurchaseOrderDto,
  ): Promise<PurchaseOrderView> {
    const po = await this.get(id);
    if (po.status !== PO_STATUS.DRAFT) {
      throw new ConflictException(
        'Only a draft purchase order can be changed.',
      );
    }
    await this.prisma.$transaction(async (tx) => {
      const data = await this.prepare(tx, dto);
      await tx.purchaseOrderItem.deleteMany({ where: { orderId: id } });
      await tx.purchaseOrder.update({
        where: { id },
        data: { ...data.header, items: { create: data.items } },
      });
    });
    return this.findOne(id);
  }

  async approve(id: number): Promise<PurchaseOrderView> {
    const po = await this.get(id);
    if (po.status !== PO_STATUS.DRAFT) {
      throw new ConflictException(
        'Only a draft purchase order can be approved.',
      );
    }
    await this.prisma.purchaseOrder.update({
      where: { id },
      data: { status: PO_STATUS.APPROVED },
    });
    return this.findOne(id);
  }

  async cancel(id: number): Promise<PurchaseOrderView> {
    const po = await this.get(id);
    if (po.status !== PO_STATUS.DRAFT && po.status !== PO_STATUS.APPROVED) {
      throw new ConflictException(
        `A ${po.status.toLowerCase()} purchase order cannot be cancelled.`,
      );
    }
    await this.prisma.purchaseOrder.update({
      where: { id },
      data: { status: PO_STATUS.CANCELLED },
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const po = await this.get(id);
    if (po.status !== PO_STATUS.DRAFT) {
      throw new ConflictException(
        'Only a draft purchase order can be deleted; cancel it instead.',
      );
    }
    const linked = await this.prisma.stockIn.count({
      where: { purchaseOrderId: id },
    });
    if (linked > 0) {
      throw new ConflictException('A stock-in refers to this purchase order.');
    }
    await this.prisma.purchaseOrder.delete({ where: { id } });
  }

  private async get(id: number): Promise<PoRow> {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id },
      include: INCLUDE,
    });
    if (!po) throw new NotFoundException('Purchase order not found.');
    return po;
  }

  /** Checks the supplier and packs, and works out the totals on the server. */
  private async prepare(tx: Tx, dto: SavePurchaseOrderDto) {
    if (dto.expectedDate && dto.expectedDate < dto.orderDate) {
      throw new BadRequestException(
        'Expected date cannot be before the order date.',
      );
    }
    const supplier = await tx.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) throw new BadRequestException('Supplier not found.');
    if (supplier.status !== 'ACTIVE') {
      throw new BadRequestException('This supplier is inactive.');
    }

    const seen = new Set<string>();
    for (const it of dto.items) {
      const k = key(it.medicineId, it.packUnitId);
      if (seen.has(k)) {
        throw new BadRequestException(
          'The same medicine and pack appear twice; merge the lines.',
        );
      }
      seen.add(k);
    }
    await assertPacks(tx, dto.items);
    const gst = await gstRatesFor(
      tx,
      dto.items.map((i) => i.medicineId),
      dto.orderDate,
    );

    let subTotal = 0;
    let gstTotal = 0;
    const items = dto.items.map((it) => {
      const base = round2(it.qty * it.rate);
      const rate = gst.get(it.medicineId) ?? 0;
      const tax = round2((base * rate) / 100);
      subTotal += base;
      gstTotal += tax;
      return {
        medicineId: it.medicineId,
        packUnitId: it.packUnitId,
        qty: it.qty,
        rate: dec(it.rate),
        gstRate: rate,
        lineTotal: dec(base + tax),
      };
    });

    return {
      header: {
        supplierId: dto.supplierId,
        orderDate: toDate(dto.orderDate),
        expectedDate: dto.expectedDate ? toDate(dto.expectedDate) : null,
        remarks: dto.remarks?.trim() || null,
        subTotal: dec(subTotal),
        gstTotal: dec(gstTotal),
        grandTotal: dec(subTotal + gstTotal),
      },
      items,
    };
  }

  private toView(r: PoRow, received?: Map<string, number>): PurchaseOrderView {
    return {
      id: r.id,
      poNumber: r.poNumber,
      supplierId: r.supplierId,
      supplierName: r.supplier.name,
      orderDate: isoDate(r.orderDate),
      expectedDate: isoDateOrNull(r.expectedDate),
      status: r.status,
      remarks: r.remarks,
      subTotal: num(r.subTotal),
      gstTotal: num(r.gstTotal),
      grandTotal: num(r.grandTotal),
      items: r.items.map((i) => ({
        id: i.id,
        medicineId: i.medicineId,
        medicineName: [i.medicine.brandName, i.medicine.strength]
          .filter(Boolean)
          .join(' '),
        packUnitId: i.packUnitId,
        packLabel: packLabel(i.packUnit),
        qty: i.qty,
        receivedQty: received?.get(key(i.medicineId, i.packUnitId)) ?? 0,
        rate: num(i.rate),
        gstRate: i.gstRate,
        lineTotal: num(i.lineTotal),
      })),
    };
  }
}

/** Every line must use a pack the medicine is set up with. */
export async function assertPacks(
  db: Tx | PrismaService,
  items: { medicineId: number; packUnitId: number }[],
): Promise<void> {
  const packs = await db.medicinePack.findMany({
    where: { medicineId: { in: items.map((i) => i.medicineId) } },
    select: { medicineId: true, packUnitId: true },
  });
  const ok = new Set(packs.map((p) => key(p.medicineId, p.packUnitId)));
  const bad = items.find((i) => !ok.has(key(i.medicineId, i.packUnitId)));
  if (bad) {
    throw new BadRequestException(
      `Medicine ${bad.medicineId} is not set up with pack unit ${bad.packUnitId}.`,
    );
  }
}

/** Packs received per order, per medicine + pack, from posted stock-ins. */
export async function receivedByOrder(
  db: Tx | PrismaService,
  orderIds: number[],
): Promise<Map<number, Map<string, number>>> {
  const result = new Map<number, Map<string, number>>();
  if (!orderIds.length) return result;
  const lines = await db.stockInLine.findMany({
    where: { stockIn: { purchaseOrderId: { in: orderIds }, status: 'Posted' } },
    select: {
      medicineId: true,
      packUnitId: true,
      stockIn: { select: { purchaseOrderId: true } },
      batches: { select: { receivedQty: true } },
    },
  });
  for (const l of lines) {
    const orderId = l.stockIn.purchaseOrderId!;
    const perOrder = result.get(orderId) ?? new Map<string, number>();
    const k = key(l.medicineId, l.packUnitId);
    const qty = l.batches.reduce((s, b) => s + b.receivedQty, 0);
    perOrder.set(k, (perOrder.get(k) ?? 0) + qty);
    result.set(orderId, perOrder);
  }
  return result;
}

/** Sets Partially Received / Received from what has arrived. */
export async function refreshOrderStatus(
  tx: Tx,
  orderId: number,
): Promise<void> {
  const po = await tx.purchaseOrder.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!po || po.status === PO_STATUS.CANCELLED) return;
  const received = (await receivedByOrder(tx, [orderId])).get(orderId);
  if (!received) return;
  const complete = po.items.every(
    (i) => (received.get(key(i.medicineId, i.packUnitId)) ?? 0) >= i.qty,
  );
  await tx.purchaseOrder.update({
    where: { id: orderId },
    data: { status: complete ? PO_STATUS.RECEIVED : PO_STATUS.PARTIAL },
  });
}
