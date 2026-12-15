import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import { CompositionView, SaveCompositionDto } from './composition.dto';

const WITH_COUNT = {
  _count: { select: { medicines: true } },
} satisfies Prisma.CompositionInclude;
type CompositionWithCount = Prisma.CompositionGetPayload<{
  include: typeof WITH_COUNT;
}>;

const toView = (c: CompositionWithCount): CompositionView => ({
  id: c.id,
  name: c.name,
  usedFor: c.usedFor,
  status: toApiStatus(c.status),
  medicineCount: c._count.medicines,
});

@Injectable()
export class CompositionService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<CompositionView[]> {
    const rows = await this.prisma.composition.findMany({
      include: WITH_COUNT,
      orderBy: { name: 'asc' },
    });
    return rows.map(toView);
  }

  async create(dto: SaveCompositionDto): Promise<CompositionView> {
    const name = dto.name.trim();
    await this.assertNameFree(name);
    const created = await this.prisma.composition.create({
      data: {
        name,
        nameKey: name.toLowerCase(),
        usedFor: dto.usedFor?.trim() || null,
        status: toDbStatus(dto.status),
      },
      include: WITH_COUNT,
    });
    return toView(created);
  }

  async update(id: number, dto: SaveCompositionDto): Promise<CompositionView> {
    const current = await this.get(id);
    const name = dto.name.trim();
    if (name.toLowerCase() !== current.nameKey) {
      // medicines show this name, so it can't change once used
      if (current._count.medicines > 0) {
        throw new ConflictException(
          'Medicines use this name, so it cannot be renamed.',
        );
      }
      await this.assertNameFree(name, id);
    }
    const updated = await this.prisma.composition.update({
      where: { id },
      data: {
        name,
        nameKey: name.toLowerCase(),
        usedFor: dto.usedFor?.trim() || null,
        status: toDbStatus(dto.status),
      },
      include: WITH_COUNT,
    });
    return toView(updated);
  }

  async remove(id: number): Promise<void> {
    const current = await this.get(id);
    if (current._count.medicines > 0) {
      throw new ConflictException(
        'Medicines use this generic name. Mark it Inactive instead.',
      );
    }
    await this.prisma.composition.delete({ where: { id } });
  }

  private async get(id: number): Promise<CompositionWithCount> {
    const found = await this.prisma.composition.findUnique({
      where: { id },
      include: WITH_COUNT,
    });
    if (!found) throw new NotFoundException('Generic name not found.');
    return found;
  }

  private async assertNameFree(
    name: string,
    excludeId?: number,
  ): Promise<void> {
    const taken = await this.prisma.composition.findUnique({
      where: { nameKey: name.toLowerCase() },
    });
    if (taken && taken.id !== excludeId) {
      throw new ConflictException('This generic name already exists.');
    }
  }
}
