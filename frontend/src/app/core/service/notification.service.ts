import { Injectable, inject, signal } from '@angular/core';
import { AppNotification } from '../interface/notification.interface';
import {
  AlertCategory,
  AlertChannel,
  AlertSeverity,
} from '../constrains/notification.constant';
import { ApiService } from './api.service';
import type { Loadable } from './data-sync.service';

/** Alert as GET /api/notifications returns it. */
interface NotificationDto {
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

const toNotification = (n: NotificationDto): AppNotification => ({
  id: n.id,
  category: n.category as AlertCategory,
  severity: n.severity as AlertSeverity,
  title: n.title,
  message: n.message,
  channel: n.channel as AlertChannel,
  createdAt: n.createdAt,
  read: n.read,
  acknowledged: n.acknowledged,
});

/**
 * Alerts from the API, cached in a signal so the alert centre and the header
 * bell can read them synchronously. Changes go to the server first.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService implements Loadable {
  private readonly api = inject(ApiService);
  private readonly _items = signal<AppNotification[]>([]);
  readonly items = this._items.asReadonly();

  /** Raises any new stock / expiry alerts, then lists them all. */
  async load(): Promise<void> {
    await this.api.post('notifications/scan');
    const rows = await this.api.get<NotificationDto[]>('notifications');
    this._items.set(rows.map(toNotification));
  }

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

  /** BR-NOTIF-06 — mark a single alert as read. */
  async markRead(id: number): Promise<void> {
    this.replace(
      toNotification(await this.api.post<NotificationDto>(`notifications/${id}/read`)),
    );
  }

  /** BR-NOTIF-07 — acknowledge an alert; also marks it read and stops escalation. */
  async acknowledge(id: number): Promise<void> {
    this.replace(
      toNotification(
        await this.api.post<NotificationDto>(`notifications/${id}/acknowledge`),
      ),
    );
  }

  async markAllRead(): Promise<void> {
    await this.api.post('notifications/read-all');
    this._items.update((items) => items.map((n) => ({ ...n, read: true })));
  }

  private replace(saved: AppNotification): void {
    this._items.update((items) =>
      items.map((n) => (n.id === saved.id ? saved : n)),
    );
  }
}
