import { randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, RecordStatus } from '@prisma/client';
import { currentGst } from '../category/category.service';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import { MedicineView, SaveMedicineDto } from './medicine.dto';

const DETAIL = {
  subCategory: {
    include: { parent: true, gstRates: { orderBy: { effectiveFrom: 'asc' } } },
  },
  compositions: {
    include: { composition: true },
    orderBy: { position: 'asc' },
  },
  packs: { include: { packUnit: true }, orderBy: { id: 'asc' } },
  _count: {
    select: {
      batches: true,
      purchaseOrderItems: true,
      stockInLines: true,
      salesItems: true,
    },
  },
} satisfies Prisma.MedicineInclude;
type MedicineRow = Prisma.MedicineGetPayload<{ include: typeof DETAIL }>;
type Tx = Prisma.TransactionClient;

const medicineCode = (id: number): string =>
  `MED-${String(id).padStart(4, '0')}`;

@Injectable()
export class MedicineService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<MedicineView[]> {
    const rows = await this.prisma.medicine.findMany({
      include: DETAIL,
      orderBy: { brandName: 'asc' },
    });
    return rows.map((r) => this.toView(r));
  }

  async findOne(id: number): Promise<MedicineView> {
    return this.toView(await this.get(id));
  }

  async create(dto: SaveMedicineDto): Promise<MedicineView> {
    await this.validateRefs(dto);
    await this.assertNotDuplicate(dto);

    const id = await this.prisma.$transaction(async (tx) => {
      // the code comes from the new id, so insert first with a placeholder
      const created = await tx.medicine.create({
        data: {
          ...this.fields(dto),
          // 20 chars, the column's limit
          code: `TMP-${randomBytes(8).toString('hex')}`,
        },
      });
      const code = medicineCode(created.id);
      await tx.medicine.update({ where: { id: created.id }, data: { code } });
      await this.writeCompositions(tx, created.id, dto.compositionIds ?? []);
      await tx.medicinePack.createMany({
        data: dto.packs.map((p, i) => ({
          medicineId: created.id,
          packUnitId: p.packUnitId,
          medicineType: p.medicineType.trim(),
          barcode: p.barcode?.trim() || null,
          hsnCode: p.hsnCode,
          sku: `${code}-P${i + 1}`,
        })),
      });
      return created.id;
    });
    return this.findOne(id);
  }

  async update(id: number, dto: SaveMedicineDto): Promise<MedicineView> {
    const current = await this.get(id);
    await this.validateRefs(dto);
    await this.assertNotDuplicate(dto, id);

    const existingIds = new Set(current.packs.map((p) => p.id));
    for (const p of dto.packs) {
      if (p.id !== undefined && !existingIds.has(p.id)) {
        throw new BadRequestException(
          `Pack ${p.id} does not belong to this medicine.`,
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.medicine.update({ where: { id }, data: this.fields(dto) });
      await tx.medicineComposition.deleteMany({ where: { medicineId: id } });
      await this.writeCompositions(tx, id, dto.compositionIds ?? []);

      // packs left out of the request are removed; kept packs keep their SKU
      const keptIds = dto.packs.flatMap((p) =>
        p.id === undefined ? [] : [p.id],
      );
      await tx.medicinePack.deleteMany({
        where: { medicineId: id, id: { notIn: keptIds } },
      });

      let nextNo = this.nextPackNo(current.packs.map((p) => p.sku));
      for (const p of dto.packs) {
        const data = {
          packUnitId: p.packUnitId,
          medicineType: p.medicineType.trim(),
          barcode: p.barcode?.trim() || null,
          hsnCode: p.hsnCode,
        };
        if (p.id === undefined) {
          await tx.medicinePack.create({
            data: {
              ...data,
              medicineId: id,
              sku: `${current.code}-P${nextNo++}`,
            },
          });
        } else {
          await tx.medicinePack.update({ where: { id: p.id }, data });
        }
      }
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    await this.get(id);
    const [batches, orders, receipts, sales] = await Promise.all([
      this.prisma.batch.count({ where: { medicineId: id } }),
      this.prisma.purchaseOrderItem.count({ where: { medicineId: id } }),
      this.prisma.stockInLine.count({ where: { medicineId: id } }),
      this.prisma.salesItem.count({ where: { medicineId: id } }),
    ]);
    if (batches + orders + receipts + sales > 0) {
      throw new ConflictException(
        'This medicine has stock or transactions, so it can only be deactivated.',
      );
    }
    await this.prisma.medicine.delete({ where: { id } });
  }

  // ── helpers ──────────────────────────────────────────────
  private fields(
    dto: SaveMedicineDto,
  ): Omit<Prisma.MedicineUncheckedCreateInput, 'code'> {
    return {
      brandName: dto.brandName.trim(),
      strength: dto.strength?.trim() || null,
      manufacturer: dto.manufacturer?.trim() ?? '',
      subCategoryId: dto.subCategoryId,
      scheduleType: dto.scheduleType,
      prescriptionRequired: dto.prescriptionRequired,
      reorderLevel: dto.reorderLevel,
      rackLocation: dto.rackLocation?.trim() || null,
      mrp: new Prisma.Decimal(dto.mrp),
      status: toDbStatus(dto.status),
    };
  }

  private async writeCompositions(
    tx: Tx,
    medicineId: number,
    ids: number[],
  ): Promise<void> {
    await tx.medicineComposition.createMany({
      data: ids.map((compositionId, position) => ({
        medicineId,
        compositionId,
        position,
      })),
    });
  }

  /** Next free "-P<n>" number, so a re-added pack never reuses an old SKU. */
  private nextPackNo(skus: string[]): number {
    const nums = skus.map((s) => Number(/-P(\d+)$/.exec(s)?.[1] ?? 0));
    return Math.max(0, ...nums) + 1;
  }

  private async validateRefs(dto: SaveMedicineDto): Promise<void> {
    const sub = await this.prisma.category.findUnique({
      where: { id: dto.subCategoryId },
    });
    if (!sub || sub.parentId === null) {
      throw new BadRequestException(
        'Choose a sub-category (GST is set there).',
      );
    }

    const comps = await this.prisma.composition.findMany({
      where: { id: { in: dto.compositionIds ?? [] } },
    });
    if (comps.length !== (dto.compositionIds ?? []).length) {
      throw new BadRequestException(
        'One or more generic names were not found.',
      );
    }
    if (comps.some((c) => c.status !== RecordStatus.ACTIVE)) {
      throw new BadRequestException('Inactive generic names cannot be used.');
    }

    const unitIds = [...new Set(dto.packs.map((p) => p.packUnitId))];
    const units = await this.prisma.packUnit.count({
      where: { id: { in: unitIds } },
    });
    if (units !== unitIds.length)
      throw new BadRequestException('One or more pack sizes were not found.');

    const barcodes = dto.packs.flatMap((p) =>
      p.barcode?.trim() ? [p.barcode.trim()] : [],
    );
    if (new Set(barcodes).size !== barcodes.length) {
      throw new BadRequestException('Two packs cannot share a barcode.');
    }
  }

  /** Same brand and strength already exists in this sub-category. */
  private async assertNotDuplicate(
    dto: SaveMedicineDto,
    excludeId?: number,
  ): Promise<void> {
    const taken = await this.prisma.medicine.findFirst({
      where: {
        subCategoryId: dto.subCategoryId,
        brandName: { equals: dto.brandName.trim(), mode: 'insensitive' },
        strength: dto.strength?.trim()
          ? { equals: dto.strength.trim(), mode: 'insensitive' }
          : null,
        id: excludeId ? { not: excludeId } : undefined,
      },
    });
    if (taken)
      throw new ConflictException(
        'This medicine already exists in this sub-category.',
      );
  }

  private async get(id: number): Promise<MedicineRow> {
    const found = await this.prisma.medicine.findUnique({
      where: { id },
      include: DETAIL,
    });
    if (!found) throw new NotFoundException('Medicine not found.');
    return found;
  }

  private toView(m: MedicineRow): MedicineView {
    const compositions = m.compositions.map((c) => ({
      id: c.composition.id,
      name: c.composition.name,
    }));
    return {
      id: m.id,
      code: m.code,
      brandName: m.brandName,
      strength: m.strength,
      genericName: compositions.map((c) => c.name).join(' + '),
      compositions,
      manufacturer: m.manufacturer,
      subCategoryId: m.subCategoryId,
      subCategory: m.subCategory.name,
      category: m.subCategory.parent?.name ?? '',
      gstSlab: currentGst(m.subCategory.gstRates),
      scheduleType: m.scheduleType,
      prescriptionRequired: m.prescriptionRequired,
      reorderLevel: m.reorderLevel,
      rackLocation: m.rackLocation,
      mrp: m.mrp.toNumber(),
      status: toApiStatus(m.status),
      inUse:
        m._count.batches +
          m._count.purchaseOrderItems +
          m._count.stockInLines +
          m._count.salesItems >
        0,
      packs: m.packs.map((p) => ({
        id: p.id,
        packUnitId: p.packUnitId,
        packName: `${p.packUnit.packType} of ${p.packUnit.quantity} ${p.packUnit.baseUnit}`,
        medicineType: p.medicineType,
        sku: p.sku,
        barcode: p.barcode,
        hsnCode: p.hsnCode,
      })),
    };
  }
}
