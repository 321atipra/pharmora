import { Injectable, signal } from '@angular/core';
import { AppNotification } from '../interface/notification.interface';
import {
  AlertCategory,
  AlertChannel,
  AlertSeverity,
} from '../constrains/notification.constant';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly _items = signal<AppNotification[]>([
    {
      id: 1,
      category: AlertCategory.LOW_STOCK,
      severity: AlertSeverity.WARNING,
      title: 'Low stock — Mox 500',
      message:
        'Amoxicillin 500mg (Mox 500) available quantity 42 has fallen below the reorder level of 80. Raise a purchase order.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-09T08:15:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 2,
      category: AlertCategory.NEAR_EXPIRY,
      severity: AlertSeverity.WARNING,
      title: 'Batch nearing expiry — Azithral 250',
      message:
        'Batch AZ2405 of Azithromycin 250mg (Azithral 250) expires on 2026-09-30. 60 units on hand — plan a return or discount.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-09T07:50:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 3,
      category: AlertCategory.EXPIRED,
      severity: AlertSeverity.CRITICAL,
      title: 'Expired batch auto-blocked — Pan 40',
      message:
        'Batch PN2312 of Pantoprazole 40mg (Pan 40) expired on 2026-06-30 and has been auto-blocked from sale. Write off 24 units.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-08T18:05:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 4,
      category: AlertCategory.PO_APPROVAL,
      severity: AlertSeverity.INFO,
      title: 'PO #123 pending approval',
      message:
        'Purchase Order PO-2026-0123 for ₹1,45,600 to Sun Pharma is awaiting Store Manager approval.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-08T16:30:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 5,
      category: AlertCategory.DISCOUNT_APPROVAL,
      severity: AlertSeverity.WARNING,
      title: 'Abnormal discount requested',
      message:
        'Cashier Ravi requested a 12% discount on invoice INV-2026-0842, exceeding the 5% cashier cap. Approve or reject.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-09T09:02:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 6,
      category: AlertCategory.PAYMENT_DUE,
      severity: AlertSeverity.WARNING,
      title: 'Supplier payment due — Alkem',
      message:
        'Payable of ₹87,250 to Alkem Laboratories is due on 2026-07-12 per net-30 credit terms.',
      channel: AlertChannel.EMAIL,
      createdAt: '2026-07-08T10:00:00',
      read: true,
      acknowledged: false,
    },
    {
      id: 7,
      category: AlertCategory.CREDIT_LIMIT,
      severity: AlertSeverity.CRITICAL,
      title: 'Credit limit exceeded — City Clinic',
      message:
        'City Clinic outstanding of ₹52,000 would breach the ₹50,000 credit limit at billing. Collect payment before extending credit.',
      channel: AlertChannel.SMS,
      createdAt: '2026-07-09T11:20:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 8,
      category: AlertCategory.SYSTEM,
      severity: AlertSeverity.CRITICAL,
      title: 'Drug licence renewal due',
      message:
        'Drug Licence DL-20B/20C expires on 2026-08-31. Renew before the statutory deadline to avoid a compliance lapse.',
      channel: AlertChannel.EMAIL,
      createdAt: '2026-07-07T09:00:00',
      read: false,
      acknowledged: false,
    },
    {
      id: 9,
      category: AlertCategory.SYSTEM,
      severity: AlertSeverity.INFO,
      title: 'Failed login attempts detected',
      message:
        'User account "cashier2" was locked after 5 failed login attempts from IP 192.168.1.44. Investigate if unexpected.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-08T22:14:00',
      read: true,
      acknowledged: true,
    },
    {
      id: 10,
      category: AlertCategory.LOW_STOCK,
      severity: AlertSeverity.INFO,
      title: 'Low stock — Electral',
      message:
        'ORS Sachet (Electral) available quantity 180 is approaching the reorder level of 200.',
      channel: AlertChannel.IN_APP,
      createdAt: '2026-07-08T14:40:00',
      read: true,
      acknowledged: false,
    },
  ]);

  getAll(): AppNotification[] {
    return this._items();
  }

  unreadCount(): number {
    return this._items().filter((n) => !n.read).length;
  }

  criticalCount(): number {
    return this._items().filter(
      (n) => n.severity === AlertSeverity.CRITICAL && !n.read,
    ).length;
  }

  acknowledgedCount(): number {
    return this._items().filter((n) => n.acknowledged).length;
  }

  countByCategory(category: string): number {
    return this._items().filter((n) => n.category === category).length;
  }

  /** BR-NOTIF-06 — mark a single alert as read. */
  markRead(id: number): void {
    this._items.update((items) =>
      items.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  }

  /** BR-NOTIF-07 — acknowledge an alert; also marks it read and stops escalation. */
  acknowledge(id: number): void {
    this._items.update((items) =>
      items.map((n) =>
        n.id === id ? { ...n, read: true, acknowledged: true } : n,
      ),
    );
  }

  markAllRead(): void {
    this._items.update((items) => items.map((n) => ({ ...n, read: true })));
  }
}
