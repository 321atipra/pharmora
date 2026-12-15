import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PackUnitView, SavePackUnitDto } from './pack-unit.dto';

interface PackUnitRow {
  id: number;
  packType: string;
  quantity: number;
  baseUnit: string;
  packs: { medicineId: number }[];
}

const toView = (u: PackUnitRow): PackUnitView => ({
  id: u.id,
  packType: u.packType,
  quantity: u.quantity,
  baseUnit: u.baseUnit,
  name: `${u.packType} of ${u.quantity} ${u.baseUnit}`,
  medicineCount: new Set(u.packs.map((p) => p.medicineId)).size,
});

const WITH_PACKS = { packs: { select: { medicineId: true } } } as const;

@Injectable()
export class PackUnitService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<PackUnitView[]> {
    const rows = await this.prisma.packUnit.findMany({
      include: WITH_PACKS,
      orderBy: [{ packType: 'asc' }, { baseUnit: 'asc' }, { quantity: 'asc' }],
    });
    return rows.map(toView);
  }

  async create(dto: SavePackUnitDto): Promise<PackUnitView> {
    await this.assertFree(dto);
    return toView(
      await this.prisma.packUnit.create({ data: dto, include: WITH_PACKS }),
    );
  }

  async update(id: number, dto: SavePackUnitDto): Promise<PackUnitView> {
    await this.get(id);
    await this.assertFree(dto, id);
    return toView(
      await this.prisma.packUnit.update({
        where: { id },
        data: dto,
        include: WITH_PACKS,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    const current = await this.get(id);
    if (current.packs.length > 0) {
      throw new ConflictException(
        'Medicines use this pack size, so it cannot be deleted.',
      );
    }
    await this.prisma.packUnit.delete({ where: { id } });
  }

  private async get(id: number): Promise<PackUnitRow> {
    const found = await this.prisma.packUnit.findUnique({
      where: { id },
      include: WITH_PACKS,
    });
    if (!found) throw new NotFoundException('Pack size not found.');
    return found;
  }

  private async assertFree(
    dto: SavePackUnitDto,
    excludeId?: number,
  ): Promise<void> {
    const taken = await this.prisma.packUnit.findUnique({
      where: { packType_quantity_baseUnit: dto },
    });
    if (taken && taken.id !== excludeId)
      throw new ConflictException('This pack size already exists.');
  }
}
