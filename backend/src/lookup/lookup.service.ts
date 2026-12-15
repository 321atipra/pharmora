import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LookupValue, Prisma } from '@prisma/client';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateLookupDto,
  LookupTypeView,
  LookupView,
  UpdateLookupDto,
} from './lookup.dto';
import {
  LOOKUP_TYPE_KEYS,
  LOOKUP_TYPES,
  LookupType,
  lookupKey,
} from './lookup.types';

type Usage = Map<string, number>;

const ORDER: Prisma.LookupValueOrderByWithRelationInput[] = [
  { type: 'asc' },
  { sortOrder: 'asc' },
  { value: 'asc' },
];

function tally<T>(
  rows: T[],
  key: (r: T) => string | null,
  count: (r: T) => number,
): Usage {
  const usage: Usage = new Map();
  for (const r of rows) {
    const k = key(r);
    if (k !== null)
      usage.set(lookupKey(k), (usage.get(lookupKey(k)) ?? 0) + count(r));
  }
  return usage;
}

const stateOf = (address: Prisma.JsonValue): string | null => {
  if (address && typeof address === 'object' && !Array.isArray(address)) {
    const state = address['state'];
    return typeof state === 'string' ? state : null;
  }
  return null;
};

@Injectable()
export class LookupService {
  constructor(private readonly prisma: PrismaService) {}

  types(): LookupTypeView[] {
    return LOOKUP_TYPE_KEYS.map((type) => {
      const { label, numeric, maxLength } = LOOKUP_TYPES[type];
      return { type, label, numeric, maxLength };
    });
  }

  async findAll(type?: LookupType): Promise<LookupView[]> {
    const rows = await this.prisma.lookupValue.findMany({
      where: type ? { type } : undefined,
      orderBy: ORDER,
    });
    const types = [...new Set(rows.map((r) => r.type as LookupType))];
    const usage = new Map<string, Usage>();
    for (const t of types) usage.set(t, await this.usage(t));
    return rows.map((r) =>
      this.toView(r, usage.get(r.type)?.get(r.valueKey) ?? 0),
    );
  }

  async findOne(id: number): Promise<LookupView> {
    const row = await this.get(id);
    return this.toView(row, await this.usedBy(row));
  }

  /** True when `value` is in the master for `type` (switched off counts, so old records stay editable). */
  async exists(type: LookupType, value: unknown): Promise<boolean> {
    if (typeof value !== 'string' && typeof value !== 'number') return false;
    const found = await this.prisma.lookupValue.findUnique({
      where: { type_valueKey: { type, valueKey: lookupKey(String(value)) } },
      select: { id: true },
    });
    return found !== null;
  }

  async create(dto: CreateLookupDto): Promise<LookupView> {
    const value = this.clean(dto.type, dto.value);
    await this.assertFree(dto.type, value);
    const row = await this.prisma.lookupValue.create({
      data: {
        type: dto.type,
        value,
        valueKey: lookupKey(value),
        sortOrder: dto.sortOrder ?? (await this.nextOrder(dto.type)),
        status: toDbStatus(dto.status),
      },
    });
    return this.toView(row, 0);
  }

  async update(id: number, dto: UpdateLookupDto): Promise<LookupView> {
    const row = await this.get(id);
    const type = row.type as LookupType;
    const value = this.clean(type, dto.value);
    const renamed = value !== row.value;
    const inUse = await this.usedBy(row);

    if (row.isSystem && (renamed || dto.status !== 'Active')) {
      throw new ConflictException(
        `"${row.value}" is built in: only its order can be changed.`,
      );
    }
    if (renamed) {
      // a change of letter case only keeps the same key, so records still match
      if (lookupKey(value) !== row.valueKey) {
        if (inUse > 0) {
          throw new ConflictException(
            `"${row.value}" is used by ${inUse} record(s) and can't be renamed. Add a new value and switch this one off instead.`,
          );
        }
        await this.assertFree(type, value, id);
      }
    }

    const saved = await this.prisma.lookupValue.update({
      where: { id },
      data: {
        value,
        valueKey: lookupKey(value),
        sortOrder: dto.sortOrder ?? row.sortOrder,
        status: toDbStatus(dto.status),
      },
    });
    return this.toView(saved, inUse);
  }

  async remove(id: number): Promise<void> {
    const row = await this.get(id);
    if (row.isSystem) {
      throw new ConflictException(
        `"${row.value}" is built in and can't be deleted.`,
      );
    }
    const inUse = await this.usedBy(row);
    if (inUse > 0) {
      throw new ConflictException(
        `"${row.value}" is used by ${inUse} record(s) and can't be deleted. Switch it off instead.`,
      );
    }
    await this.prisma.lookupValue.delete({ where: { id } });
  }

  // ── helpers ──────────────────────────────────────────

  private toView(r: LookupValue, inUse: number): LookupView {
    return {
      id: r.id,
      type: r.type as LookupType,
      value: r.value,
      sortOrder: r.sortOrder,
      status: toApiStatus(r.status),
      isSystem: r.isSystem,
      inUse,
    };
  }

  private async get(id: number): Promise<LookupValue> {
    const row = await this.prisma.lookupValue.findUnique({ where: { id } });
    if (!row) throw new NotFoundException(`Master data value ${id} not found.`);
    return row;
  }

  private clean(type: LookupType, raw: string): string {
    const value = raw.trim().replace(/\s+/g, ' ');
    const cfg = LOOKUP_TYPES[type];
    if (!value) throw new BadRequestException('Value is required.');
    if (value.length > cfg.maxLength) {
      throw new BadRequestException(
        `${cfg.label} can be at most ${cfg.maxLength} characters.`,
      );
    }
    if (cfg.numeric) {
      const n = Number(value);
      if (!/^\d{1,3}$/.test(value) || n > 100) {
        throw new BadRequestException(
          `${cfg.label} must be a whole number from 0 to 100.`,
        );
      }
      return String(n);
    }
    return value;
  }

  private async assertFree(
    type: LookupType,
    value: string,
    exceptId?: number,
  ): Promise<void> {
    const clash = await this.prisma.lookupValue.findUnique({
      where: { type_valueKey: { type, valueKey: lookupKey(value) } },
      select: { id: true },
    });
    if (clash && clash.id !== exceptId) {
      throw new ConflictException(
        `"${value}" already exists in ${LOOKUP_TYPES[type].label}.`,
      );
    }
  }

  private async nextOrder(type: LookupType): Promise<number> {
    const last = await this.prisma.lookupValue.aggregate({
      where: { type },
      _max: { sortOrder: true },
    });
    return (last._max.sortOrder ?? 0) + 1;
  }

  private async usedBy(row: LookupValue): Promise<number> {
    return (await this.usage(row.type as LookupType)).get(row.valueKey) ?? 0;
  }

  /** Lower-cased value → number of records using it, for one list. */
  private async usage(type: LookupType): Promise<Usage> {
    const db = this.prisma;
    switch (type) {
      case 'MEDICINE_TYPE': {
        const rows = await db.medicinePack.groupBy({
          by: ['medicineType'],
          _count: true,
        });
        return tally(
          rows,
          (r) => r.medicineType,
          (r) => r._count,
        );
      }
      case 'PACK_TYPE': {
        const rows = await db.packUnit.groupBy({
          by: ['packType'],
          _count: true,
        });
        return tally(
          rows,
          (r) => r.packType,
          (r) => r._count,
        );
      }
      case 'BASE_UNIT': {
        const rows = await db.packUnit.groupBy({
          by: ['baseUnit'],
          _count: true,
        });
        return tally(
          rows,
          (r) => r.baseUnit,
          (r) => r._count,
        );
      }
      case 'GST_SLAB': {
        const rows = await db.gstRate.groupBy({ by: ['rate'], _count: true });
        return tally(
          rows,
          (r) => String(r.rate),
          (r) => r._count,
        );
      }
      case 'PAYMENT_TERM': {
        const rows = await db.supplier.groupBy({
          by: ['paymentTerm'],
          _count: true,
        });
        return tally(
          rows,
          (r) => r.paymentTerm,
          (r) => r._count,
        );
      }
      case 'CUSTOMER_TYPE': {
        const rows = await db.customer.groupBy({
          by: ['customerType'],
          _count: true,
        });
        return tally(
          rows,
          (r) => r.customerType,
          (r) => r._count,
        );
      }
      case 'SALE_PAYMENT_MODE': {
        const rows = await db.salesInvoice.groupBy({
          by: ['paymentMode'],
          _count: true,
        });
        return tally(
          rows,
          (r) => r.paymentMode,
          (r) => r._count,
        );
      }
      case 'PAYMENT_MODE': {
        const [payments, stockIns] = await Promise.all([
          db.customerPayment.groupBy({ by: ['paymentMode'], _count: true }),
          db.stockIn.groupBy({ by: ['paymentMode'], _count: true }),
        ]);
        const usage = tally(
          payments,
          (r) => r.paymentMode,
          (r) => r._count,
        );
        for (const [k, n] of tally(
          stockIns,
          (r) => r.paymentMode,
          (r) => r._count,
        )) {
          usage.set(k, (usage.get(k) ?? 0) + n);
        }
        return usage;
      }
      case 'GENDER': {
        const rows = await db.staff.groupBy({ by: ['gender'], _count: true });
        return tally(
          rows,
          (r) => r.gender,
          (r) => r._count,
        );
      }
      case 'STATE': {
        const staff = await db.staff.findMany({
          select: { permanentAddress: true, communicationAddress: true },
        });
        // a staff member counts once per state, even if both addresses match
        const states = staff.flatMap((s) => [
          ...new Set(
            [
              stateOf(s.permanentAddress),
              stateOf(s.communicationAddress),
            ].filter((x): x is string => x !== null),
          ),
        ]);
        return tally(
          states,
          (s) => s,
          () => 1,
        );
      }
    }
  }
}
