import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Supplier } from '@prisma/client';
import { isoDate, toDate } from '../common/dates';
import { dec, num, round2 } from '../common/money';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import {
  SaveSupplierDto,
  SupplierLedgerView,
  SupplierPaymentDto,
  SupplierView,
} from './supplier.dto';

type Tx = Prisma.TransactionClient;

/** Ledger entry types (credit raises the balance, debit lowers it). */
export const LEDGER = {
  PURCHASE: 'Purchase',
  PAYMENT: 'Payment',
  PURCHASE_RETURN: 'Purchase Return',
} as const;

@Injectable()
export class SupplierService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<SupplierView[]> {
    const [suppliers, balances, usage] = await Promise.all([
      this.prisma.supplier.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.supplierLedger.groupBy({
        by: ['supplierId'],
        _sum: { credit: true, debit: true },
      }),
      this.prisma.supplier.findMany({
        select: {
          id: true,
          _count: {
            select: { ledger: true, purchaseOrders: true, stockIns: true },
          },
        },
      }),
    ]);
    const balanceOf = new Map(
      balances.map((b) => [
        b.supplierId,
        round2(num(b._sum.credit) - num(b._sum.debit)),
      ]),
    );
    const used = new Map(
      usage.map((u) => [
        u.id,
        u._count.ledger + u._count.purchaseOrders + u._count.stockIns > 0,
      ]),
    );
    return suppliers.map((s) =>
      this.toView(s, balanceOf.get(s.id) ?? 0, used.get(s.id) ?? false),
    );
  }

  async findOne(id: number): Promise<SupplierView> {
    const s = await this.get(id);
    return this.toView(s, await this.balance(id), await this.inUse(id));
  }

  async create(dto: SaveSupplierDto): Promise<SupplierView> {
    await this.assertGstinFree(dto.gstin);
    const s = await this.prisma.supplier.create({ data: this.fields(dto) });
    return this.toView(s, 0, false);
  }

  async update(id: number, dto: SaveSupplierDto): Promise<SupplierView> {
    await this.get(id);
    await this.assertGstinFree(dto.gstin, id);
    await this.prisma.supplier.update({
      where: { id },
      data: this.fields(dto),
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    await this.get(id);
    if (await this.inUse(id)) {
      throw new ConflictException(
        'This supplier has linked transactions and can only be deactivated.',
      );
    }
    await this.prisma.supplier.delete({ where: { id } });
  }

  async ledger(id: number): Promise<SupplierLedgerView[]> {
    await this.get(id);
    const rows = await this.prisma.supplierLedger.findMany({
      where: { supplierId: id },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
    let balance = 0;
    return rows.map((r) => {
      balance = round2(balance + num(r.credit) - num(r.debit));
      return {
        id: r.id,
        date: isoDate(r.date),
        txnType: r.txnType,
        referenceNo: r.referenceNo,
        debit: num(r.debit),
        credit: num(r.credit),
        balance,
      };
    });
  }

  async recordPayment(
    id: number,
    dto: SupplierPaymentDto,
  ): Promise<SupplierLedgerView[]> {
    await this.get(id);
    const owed = await this.balance(id);
    if (dto.amount > owed) {
      throw new BadRequestException(
        `Payment is more than the ₹${owed.toFixed(2)} owed to this supplier.`,
      );
    }
    await this.prisma.supplierLedger.create({
      data: {
        supplierId: id,
        date: toDate(dto.date),
        txnType: LEDGER.PAYMENT,
        referenceNo: dto.reference?.trim() || `${dto.paymentMode} payment`,
        debit: dec(dto.amount),
      },
    });
    return this.ledger(id);
  }

  /** Writes a ledger row inside another module's transaction (stock-in, returns). */
  async addEntry(
    tx: Tx,
    entry: {
      supplierId: number;
      date: string;
      txnType: string;
      referenceNo: string;
      debit?: number;
      credit?: number;
    },
  ): Promise<void> {
    await tx.supplierLedger.create({
      data: {
        supplierId: entry.supplierId,
        date: toDate(entry.date),
        txnType: entry.txnType,
        referenceNo: entry.referenceNo,
        debit: dec(entry.debit ?? 0),
        credit: dec(entry.credit ?? 0),
      },
    });
  }

  private async balance(id: number): Promise<number> {
    const sum = await this.prisma.supplierLedger.aggregate({
      where: { supplierId: id },
      _sum: { credit: true, debit: true },
    });
    return round2(num(sum._sum.credit) - num(sum._sum.debit));
  }

  private async inUse(id: number): Promise<boolean> {
    const c = await this.prisma.supplier.findUnique({
      where: { id },
      select: {
        _count: {
          select: { ledger: true, purchaseOrders: true, stockIns: true },
        },
      },
    });
    return (
      !!c && c._count.ledger + c._count.purchaseOrders + c._count.stockIns > 0
    );
  }

  private async get(id: number): Promise<Supplier> {
    const s = await this.prisma.supplier.findUnique({ where: { id } });
    if (!s) throw new NotFoundException('Supplier not found.');
    return s;
  }

  private async assertGstinFree(
    gstin?: string,
    excludeId?: number,
  ): Promise<void> {
    if (!gstin) return;
    const taken = await this.prisma.supplier.findUnique({ where: { gstin } });
    if (taken && taken.id !== excludeId) {
      throw new ConflictException('Another supplier already has this GSTIN.');
    }
  }

  private fields(dto: SaveSupplierDto): Prisma.SupplierCreateInput {
    return {
      name: dto.name.trim(),
      gstin: dto.gstin || null,
      drugLicenseNo: dto.drugLicenseNo?.trim() || null,
      contactPerson: dto.contactPerson?.trim() || null,
      phone: dto.phone,
      email: dto.email?.trim() || null,
      address: dto.address?.trim() || null,
      paymentTerm: dto.paymentTerm,
      status: toDbStatus(dto.status),
    };
  }

  private toView(
    s: Supplier,
    outstandingBalance: number,
    inUse: boolean,
  ): SupplierView {
    return {
      id: s.id,
      name: s.name,
      gstin: s.gstin,
      drugLicenseNo: s.drugLicenseNo,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      address: s.address,
      paymentTerm: s.paymentTerm,
      status: toApiStatus(s.status),
      outstandingBalance,
      inUse,
    };
  }
}
