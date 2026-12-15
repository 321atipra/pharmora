import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import {
  CategoryView,
  CreateCategoryDto,
  GstRateDto,
  UpdateCategoryDto,
} from './category.dto';

const DETAIL = {
  gstRates: { orderBy: { effectiveFrom: 'asc' } },
  _count: { select: { medicines: true, children: true } },
} satisfies Prisma.CategoryInclude;
type CategoryRow = Prisma.CategoryGetPayload<{ include: typeof DETAIL }>;

/** yyyy-MM-dd of a database date (stored at UTC midnight). */
const isoDate = (d: Date): string => d.toISOString().slice(0, 10);
/** Today's local date as yyyy-MM-dd. */
const today = (): string => {
  const now = new Date();
  return isoDate(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
  );
};

/** The latest rate whose start date has arrived. */
export function currentGst(
  rates: { rate: number; effectiveFrom: Date }[],
  on = today(),
): number | null {
  let current: number | null = null;
  for (const r of rates) {
    if (isoDate(r.effectiveFrom) <= on) current = r.rate;
  }
  return current;
}

@Injectable()
export class CategoryService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<CategoryView[]> {
    const rows = await this.prisma.category.findMany({
      include: DETAIL,
      orderBy: { name: 'asc' },
    });
    // a category's count is the total of its sub-categories
    const childTotals = new Map<number, number>();
    for (const r of rows) {
      if (r.parentId !== null) {
        childTotals.set(
          r.parentId,
          (childTotals.get(r.parentId) ?? 0) + r._count.medicines,
        );
      }
    }
    return rows.map((r) =>
      this.toView(
        r,
        r.parentId === null ? (childTotals.get(r.id) ?? 0) : undefined,
      ),
    );
  }

  async create(dto: CreateCategoryDto): Promise<CategoryView> {
    const parentId = dto.parentId ?? null;
    if (parentId !== null) {
      const parent = await this.prisma.category.findUnique({
        where: { id: parentId },
      });
      if (!parent) throw new NotFoundException('Parent category not found.');
      if (parent.parentId !== null) {
        throw new BadRequestException(
          'A sub-category cannot have its own sub-categories.',
        );
      }
    } else if (dto.gstRate !== undefined) {
      throw new BadRequestException(
        'GST is set on sub-categories, not top-level categories.',
      );
    }
    await this.assertNameFree(dto.name, parentId);

    const created = await this.prisma.category.create({
      data: {
        name: dto.name.trim(),
        code: dto.code?.trim() || null,
        description: dto.description?.trim() || null,
        status: toDbStatus(dto.status),
        parentId,
        gstRates:
          parentId !== null && dto.gstRate !== undefined
            ? {
                create: {
                  rate: dto.gstRate,
                  effectiveFrom: new Date(dto.gstEffectiveFrom ?? today()),
                },
              }
            : undefined,
      },
      include: DETAIL,
    });
    return this.toView(created);
  }

  async update(id: number, dto: UpdateCategoryDto): Promise<CategoryView> {
    const current = await this.get(id);
    await this.assertNameFree(dto.name, current.parentId, id);
    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        name: dto.name.trim(),
        code: dto.code?.trim() || null,
        description: dto.description?.trim() || null,
        status: toDbStatus(dto.status),
      },
      include: DETAIL,
    });
    return this.toView(updated);
  }

  /** Adds a GST rate starting on a date; earlier bills keep the rate they were made with. */
  async addGstRate(id: number, dto: GstRateDto): Promise<CategoryView> {
    const current = await this.get(id);
    if (current.parentId === null) {
      throw new BadRequestException(
        'GST is set on sub-categories, not top-level categories.',
      );
    }
    if (
      current.gstRates.some(
        (r) => isoDate(r.effectiveFrom) === dto.effectiveFrom,
      )
    ) {
      throw new ConflictException('A GST rate already starts on this date.');
    }
    await this.prisma.gstRate.create({
      data: {
        categoryId: id,
        rate: dto.rate,
        effectiveFrom: new Date(dto.effectiveFrom),
      },
    });
    return this.toView(await this.get(id));
  }

  async remove(id: number): Promise<void> {
    const current = await this.get(id);
    if (current._count.children > 0) {
      throw new ConflictException('Remove its sub-categories first.');
    }
    if (current._count.medicines > 0) {
      throw new ConflictException(
        'Medicines are assigned to this category; it can only be deactivated.',
      );
    }
    await this.prisma.category.delete({ where: { id } });
  }

  private async get(id: number): Promise<CategoryRow> {
    const found = await this.prisma.category.findUnique({
      where: { id },
      include: DETAIL,
    });
    if (!found) throw new NotFoundException('Category not found.');
    return found;
  }

  /** Names are unique (ignoring case) among siblings. */
  private async assertNameFree(
    name: string,
    parentId: number | null,
    excludeId?: number,
  ): Promise<void> {
    const taken = await this.prisma.category.findFirst({
      where: {
        parentId,
        name: { equals: name.trim(), mode: 'insensitive' },
        id: excludeId ? { not: excludeId } : undefined,
      },
    });
    if (taken)
      throw new ConflictException(
        'Category name already exists at this level.',
      );
  }

  private toView(r: CategoryRow, medicineCount?: number): CategoryView {
    return {
      id: r.id,
      name: r.name,
      parentId: r.parentId,
      code: r.code,
      description: r.description,
      status: toApiStatus(r.status),
      defaultGstSlab: r.parentId === null ? null : currentGst(r.gstRates),
      gstHistory: r.gstRates.map((g) => ({
        rate: g.rate,
        effectiveFrom: isoDate(g.effectiveFrom),
      })),
      medicineCount: medicineCount ?? r._count.medicines,
    };
  }
}
