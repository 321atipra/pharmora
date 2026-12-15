import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Staff } from '@prisma/client';
import { isoDate, isoDateOrNull, toDate, today } from '../common/dates';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import { AddressDto, SaveStaffDto, StaffView } from './staff.dto';

const maskAadhaar = (a: string | null): string | null =>
  a ? `XXXX XXXX ${a.slice(-4)}` : null;

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<StaffView[]> {
    const rows = await this.prisma.staff.findMany({ orderBy: { name: 'asc' } });
    return rows.map((s) => this.toView(s, true));
  }

  async findOne(id: number): Promise<StaffView> {
    return this.toView(await this.get(id), false);
  }

  async create(dto: SaveStaffDto): Promise<StaffView> {
    this.checkDates(dto);
    await this.assertUnique(dto);
    return this.toView(
      await this.prisma.staff.create({ data: this.fields(dto) }),
      false,
    );
  }

  async update(id: number, dto: SaveStaffDto): Promise<StaffView> {
    await this.get(id);
    this.checkDates(dto);
    await this.assertUnique(dto, id);
    return this.toView(
      await this.prisma.staff.update({ where: { id }, data: this.fields(dto) }),
      false,
    );
  }

  async remove(id: number): Promise<void> {
    await this.get(id);
    await this.prisma.staff.delete({ where: { id } });
  }

  private checkDates(dto: SaveStaffDto): void {
    if (dto.joiningDate > today()) {
      throw new BadRequestException('Joining date cannot be in the future.');
    }
    if (dto.dateOfBirth && dto.dateOfBirth >= dto.joiningDate) {
      throw new BadRequestException(
        'Date of birth must be before the joining date.',
      );
    }
  }

  private async assertUnique(
    dto: SaveStaffDto,
    excludeId?: number,
  ): Promise<void> {
    const or: Prisma.StaffWhereInput[] = [
      { employeeId: { equals: dto.employeeId.trim(), mode: 'insensitive' } },
    ];
    if (dto.pan) or.push({ pan: dto.pan });
    if (dto.aadhaar) or.push({ aadhaar: dto.aadhaar });
    const taken = await this.prisma.staff.findFirst({
      where: { OR: or, id: excludeId ? { not: excludeId } : undefined },
    });
    if (!taken) return;
    if (
      taken.employeeId.toLowerCase() === dto.employeeId.trim().toLowerCase()
    ) {
      throw new ConflictException('This employee ID is already used.');
    }
    if (dto.pan && taken.pan === dto.pan) {
      throw new ConflictException('This PAN belongs to another staff member.');
    }
    throw new ConflictException(
      'This Aadhaar number belongs to another staff member.',
    );
  }

  private async get(id: number): Promise<Staff> {
    const s = await this.prisma.staff.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Staff member not found.');
    return s;
  }

  private fields(dto: SaveStaffDto): Prisma.StaffCreateInput {
    const permanent = dto.permanentAddress ?? null;
    const communication = dto.sameAsPermanent
      ? permanent
      : (dto.communicationAddress ?? null);
    return {
      name: dto.name.trim(),
      employeeId: dto.employeeId.trim().toUpperCase(),
      phone: dto.phone,
      email: dto.email?.trim() || null,
      joiningDate: toDate(dto.joiningDate),
      gender: dto.gender ?? null,
      dateOfBirth: dto.dateOfBirth ? toDate(dto.dateOfBirth) : null,
      permanentAddress: permanent
        ? ({ ...permanent } as Prisma.InputJsonObject)
        : Prisma.DbNull,
      communicationAddress: communication
        ? ({ ...communication } as Prisma.InputJsonObject)
        : Prisma.DbNull,
      sameAsPermanent: dto.sameAsPermanent ?? false,
      pan: dto.pan ?? null,
      aadhaar: dto.aadhaar ?? null,
      status: toDbStatus(dto.status),
    };
  }

  private toView(s: Staff, masked: boolean): StaffView {
    return {
      id: s.id,
      name: s.name,
      employeeId: s.employeeId,
      phone: s.phone,
      email: s.email,
      joiningDate: isoDate(s.joiningDate),
      gender: s.gender,
      dateOfBirth: isoDateOrNull(s.dateOfBirth),
      permanentAddress: s.permanentAddress as AddressDto | null,
      communicationAddress: s.communicationAddress as AddressDto | null,
      sameAsPermanent: s.sameAsPermanent,
      pan: s.pan,
      aadhaar: masked ? maskAadhaar(s.aadhaar) : s.aadhaar,
      status: toApiStatus(s.status),
    };
  }
}
