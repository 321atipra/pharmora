import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Customer, Prisma } from '@prisma/client';
import { isoDate, toDate } from '../common/dates';
import { dec, num, round2 } from '../common/money';
import { toApiStatus, toDbStatus } from '../common/status';
import { PrismaService } from '../prisma/prisma.service';
import {
  CustomerPaymentDto,
  CustomerPurchaseView,
  CustomerView,
  SaveCustomerDto,
} from './customer.dto';

/** Bill statuses that count as a sale. */
const FINAL = ['Paid', 'Credit'];

@Injectable()
export class CustomerService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<CustomerView[]> {
    const customers = await this.prisma.customer.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { invoices: true } } },
    });
    const owed = await this.outstandingAll();
    return customers.map((c) =>
      this.toView(c, owed.get(c.id) ?? 0, c._count.invoices > 0),
    );
  }

  async findOne(id: number): Promise<CustomerView> {
    const c = await this.get(id);
    const count = await this.prisma.salesInvoice.count({
      where: { customerId: id },
    });
    return this.toView(c, await this.outstanding(id), count > 0);
  }

  /** Look a customer up by mobile number at the billing counter. */
  async findByPhone(phone: string): Promise<CustomerView> {
    const c = await this.prisma.customer.findUnique({ where: { phone } });
    if (!c) throw new NotFoundException('No customer with this mobile number.');
    return this.findOne(c.id);
  }

  async create(dto: SaveCustomerDto): Promise<CustomerView> {
    await this.assertPhoneFree(dto.phone);
    const c = await this.prisma.customer.create({ data: this.fields(dto) });
    return this.toView(c, 0, false);
  }

  async update(id: number, dto: SaveCustomerDto): Promise<CustomerView> {
    await this.get(id);
    await this.assertPhoneFree(dto.phone, id);
    await this.prisma.customer.update({
      where: { id },
      data: this.fields(dto),
    });
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const view = await this.findOne(id);
    if (view.inUse || view.outstandingBalance !== 0) {
      throw new ConflictException(
        'This customer has purchase history and can only be deactivated.',
      );
    }
    await this.prisma.customer.delete({ where: { id } });
  }

  async purchases(id: number): Promise<CustomerPurchaseView[]> {
    await this.get(id);
    const invoices = await this.prisma.salesInvoice.findMany({
      where: { customerId: id, status: { not: 'Held' } },
      orderBy: [{ invoiceDate: 'desc' }, { id: 'desc' }],
      include: { _count: { select: { items: true } } },
    });
    return invoices.map((i) => ({
      id: i.id,
      invoiceNo: i.invoiceNumber ?? '',
      date: isoDate(i.invoiceDate),
      items: i._count.items,
      amount: num(i.grandTotal),
      status: i.status,
    }));
  }

  async recordPayment(
    id: number,
    dto: CustomerPaymentDto,
  ): Promise<CustomerView> {
    await this.get(id);
    const owed = await this.outstanding(id);
    if (dto.amount > owed) {
      throw new BadRequestException(
        `Payment is more than the ₹${owed.toFixed(2)} this customer owes.`,
      );
    }
    await this.prisma.customerPayment.create({
      data: {
        customerId: id,
        date: toDate(dto.date),
        amount: dec(dto.amount),
        paymentMode: dto.paymentMode,
        reference: dto.reference?.trim() || null,
      },
    });
    return this.findOne(id);
  }

  /** What one customer owes (used by the credit-limit check at billing). */
  async outstanding(
    id: number,
    db: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<number> {
    const [bills, paid] = await Promise.all([
      db.salesInvoice.findMany({
        where: { customerId: id, status: { in: FINAL } },
        select: { grandTotal: true, paidAmount: true },
      }),
      db.customerPayment.aggregate({
        where: { customerId: id },
        _sum: { amount: true },
      }),
    ]);
    const due = bills.reduce(
      (s, b) => s + Math.max(0, num(b.grandTotal) - num(b.paidAmount)),
      0,
    );
    return round2(due - num(paid._sum.amount));
  }

  private async outstandingAll(): Promise<Map<number, number>> {
    const [bills, paid] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where: { customerId: { not: null }, status: { in: FINAL } },
        select: { customerId: true, grandTotal: true, paidAmount: true },
      }),
      this.prisma.customerPayment.groupBy({
        by: ['customerId'],
        _sum: { amount: true },
      }),
    ]);
    const owed = new Map<number, number>();
    for (const b of bills) {
      const id = b.customerId as number;
      const due = Math.max(0, num(b.grandTotal) - num(b.paidAmount));
      owed.set(id, (owed.get(id) ?? 0) + due);
    }
    for (const p of paid) {
      owed.set(
        p.customerId,
        (owed.get(p.customerId) ?? 0) - num(p._sum.amount),
      );
    }
    for (const [id, v] of owed) owed.set(id, round2(v));
    return owed;
  }

  private async get(id: number): Promise<Customer> {
    const c = await this.prisma.customer.findUnique({ where: { id } });
    if (!c) throw new NotFoundException('Customer not found.');
    return c;
  }

  private async assertPhoneFree(
    phone: string,
    excludeId?: number,
  ): Promise<void> {
    const taken = await this.prisma.customer.findUnique({ where: { phone } });
    if (taken && taken.id !== excludeId) {
      throw new ConflictException(
        'Another customer already has this mobile number.',
      );
    }
  }

  private fields(dto: SaveCustomerDto): Prisma.CustomerCreateInput {
    return {
      name: dto.name.trim(),
      phone: dto.phone,
      address: dto.address?.trim() || null,
      gstin: dto.gstin || null,
      customerType: dto.customerType,
      // a credit limit only means something for credit customers
      creditLimit: dec(dto.customerType === 'Credit' ? dto.creditLimit : 0),
      status: toDbStatus(dto.status),
    };
  }

  private toView(
    c: Customer,
    outstandingBalance: number,
    inUse: boolean,
  ): CustomerView {
    return {
      id: c.id,
      name: c.name,
      phone: c.phone,
      address: c.address,
      gstin: c.gstin,
      customerType: c.customerType,
      creditLimit: num(c.creditLimit),
      outstandingBalance,
      loyaltyPoints: c.loyaltyPoints,
      status: toApiStatus(c.status),
      inUse,
    };
  }
}
