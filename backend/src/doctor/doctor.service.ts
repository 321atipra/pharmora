import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import { DoctorView, SaveDoctorDto } from './doctor.dto';

const WITH_COUNT = {
  _count: { select: { invoices: true } },
} satisfies Prisma.DoctorInclude;
type DoctorRow = Prisma.DoctorGetPayload<{ include: typeof WITH_COUNT }>;

const toView = (d: DoctorRow): DoctorView => ({
  id: d.id,
  name: d.name,
  registrationNo: d.registrationNo,
  specialization: d.specialization,
  qualification: d.qualification,
  clinic: d.clinic,
  phone: d.phone,
  email: d.email,
  address: d.address,
  status: toApiStatus(d.status),
  prescriptionCount: d._count.invoices,
});

@Injectable()
export class DoctorService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<DoctorView[]> {
    const rows = await this.prisma.doctor.findMany({
      include: WITH_COUNT,
      orderBy: { name: 'asc' },
    });
    return rows.map(toView);
  }

  async findOne(id: number): Promise<DoctorView> {
    return toView(await this.get(id));
  }

  async create(dto: SaveDoctorDto): Promise<DoctorView> {
    await this.assertRegistrationFree(dto.registrationNo);
    return toView(
      await this.prisma.doctor.create({
        data: this.fields(dto),
        include: WITH_COUNT,
      }),
    );
  }

  async update(id: number, dto: SaveDoctorDto): Promise<DoctorView> {
    await this.get(id);
    await this.assertRegistrationFree(dto.registrationNo, id);
    return toView(
      await this.prisma.doctor.update({
        where: { id },
        data: this.fields(dto),
        include: WITH_COUNT,
      }),
    );
  }

  async remove(id: number): Promise<void> {
    const d = await this.get(id);
    if (d._count.invoices > 0) {
      throw new ConflictException(
        'Bills name this doctor, so the record can only be deactivated.',
      );
    }
    await this.prisma.doctor.delete({ where: { id } });
  }

  private async get(id: number): Promise<DoctorRow> {
    const d = await this.prisma.doctor.findUnique({
      where: { id },
      include: WITH_COUNT,
    });
    if (!d) throw new NotFoundException('Doctor not found.');
    return d;
  }

  /** Registration numbers are unique, ignoring case and spaces at the ends. */
  private async assertRegistrationFree(
    regNo: string,
    excludeId?: number,
  ): Promise<void> {
    const taken = await this.prisma.doctor.findFirst({
      where: {
        registrationNo: { equals: regNo.trim(), mode: 'insensitive' },
        id: excludeId ? { not: excludeId } : undefined,
      },
    });
    if (taken) {
      throw new ConflictException(
        'Another doctor already has this registration number.',
      );
    }
  }

  private fields(dto: SaveDoctorDto): Prisma.DoctorCreateInput {
    return {
      name: dto.name.trim(),
      registrationNo: dto.registrationNo.trim().toUpperCase(),
      specialization: dto.specialization?.trim() || null,
      qualification: dto.qualification?.trim() || null,
      clinic: dto.clinic?.trim() || null,
      phone: dto.phone || null,
      email: dto.email?.trim() || null,
      address: dto.address?.trim() || null,
      status: toDbStatus(dto.status),
    };
  }
}
