import { Injectable, NotFoundException } from '@nestjs/common';
import { Notification } from '@prisma/client';
import { daysUntil, isoDate, today } from '../common/dates';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { BATCH_STATE } from '../stock/stock-ledger';
import { perPack, qtyLabel } from '../stock/units';

export interface NotificationView {
  id: number;
  category: string;
  severity: string;
  title: string;
  message: string;
  channel: string;
  read: boolean;
  acknowledged: boolean;
  createdAt: string;
}

interface Alert {
  dedupeKey: string;
  category: string;
  severity: string;
  title: string;
  message: string;
}

const toView = (n: Notification): NotificationView => ({
  id: n.id,
  category: n.category,
  severity: n.severity,
  title: n.title,
  message: n.message,
  channel: n.channel,
  read: n.read,
  acknowledged: n.acknowledged,
  createdAt: n.createdAt.toISOString(),
});

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async findAll(filter: {
    unread?: boolean;
    category?: string;
  }): Promise<NotificationView[]> {
    const rows = await this.prisma.notification.findMany({
      where: {
        read: filter.unread ? false : undefined,
        category: filter.category,
      },
      orderBy: { id: 'desc' },
    });
    return rows.map(toView);
  }

  async unreadCount(): Promise<{ count: number }> {
    return {
      count: await this.prisma.notification.count({ where: { read: false } }),
    };
  }

  /**
   * Looks for low stock, near-expiry and expired batches and raises one alert
   * for each. An alert already raised is not raised again (dedupe key), so
   * this is safe to call often (e.g. when the alert screen opens).
   */
  async scan(): Promise<{ created: number }> {
    const nearDays = await this.settings.nearExpiryDays();
    const alerts: Alert[] = [];

    const batches = await this.prisma.batch.findMany({
      where: { qtyOnHand: { gt: 0 }, state: { not: BATCH_STATE.WRITTEN_OFF } },
      include: { medicine: { select: { brandName: true } }, packUnit: true },
    });
    for (const b of batches) {
      const days = daysUntil(b.expiryDate);
      const what = `${b.medicine.brandName} batch ${b.batchNo} (${qtyLabel(b.qtyOnHand, b.packUnit)})`;
      if (days < 0) {
        alerts.push({
          dedupeKey: `expired:batch:${b.id}`,
          category: 'Expired',
          severity: 'Critical',
          title: 'Batch expired',
          message: `${what} expired on ${isoDate(b.expiryDate)}. Return or write it off.`,
        });
      } else if (days <= nearDays) {
        alerts.push({
          dedupeKey: `near-expiry:batch:${b.id}:${isoDate(b.expiryDate)}`,
          category: 'Near Expiry',
          severity: days <= 30 ? 'Critical' : 'Warning',
          title: 'Batch near expiry',
          message: `${what} expires on ${isoDate(b.expiryDate)} (${days} days).`,
        });
      }
    }

    const meds = await this.prisma.medicine.findMany({
      where: { status: 'ACTIVE', reorderLevel: { gt: 0 } },
      include: {
        batches: {
          where: { state: BATCH_STATE.ACTIVE, qtyOnHand: { gt: 0 } },
          include: { packUnit: true },
        },
      },
    });
    // one low-stock alert per medicine per day while it stays low
    const day = today();
    for (const m of meds) {
      // stock is loose units; the reorder level is in packs
      const qty =
        Math.floor(
          m.batches
            .filter((b) => daysUntil(b.expiryDate) >= 0)
            .reduce((s, b) => s + b.qtyOnHand / perPack(b.packUnit), 0) * 10,
        ) / 10;
      if (qty <= m.reorderLevel) {
        alerts.push({
          dedupeKey: `low-stock:medicine:${m.id}:${day}`,
          category: 'Low Stock',
          severity: qty === 0 ? 'Critical' : 'Warning',
          title: qty === 0 ? 'Out of stock' : 'Low stock',
          message: `${m.brandName}: ${qty} packs left (reorder level ${m.reorderLevel}).`,
        });
      }
    }

    const res = await this.prisma.notification.createMany({
      data: alerts,
      skipDuplicates: true,
    });
    return { created: res.count };
  }

  async markRead(id: number): Promise<NotificationView> {
    await this.get(id);
    return toView(
      await this.prisma.notification.update({
        where: { id },
        data: { read: true },
      }),
    );
  }

  async acknowledge(id: number): Promise<NotificationView> {
    await this.get(id);
    return toView(
      await this.prisma.notification.update({
        where: { id },
        data: { read: true, acknowledged: true },
      }),
    );
  }

  async markAllRead(): Promise<{ updated: number }> {
    const res = await this.prisma.notification.updateMany({
      where: { read: false },
      data: { read: true },
    });
    return { updated: res.count };
  }

  private async get(id: number): Promise<Notification> {
    const n = await this.prisma.notification.findUnique({ where: { id } });
    if (!n) throw new NotFoundException('Notification not found.');
    return n;
  }
}
