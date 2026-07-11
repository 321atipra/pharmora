import {
  AlertCategory,
  AlertChannel,
  AlertSeverity,
} from '@/core/constrains/notification.constant';

export interface AppNotification {
  id: number;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  message: string;
  channel: AlertChannel;
  /** ISO datetime the alert was raised. */
  createdAt: string;
  /** BR-NOTIF-07 — remains visible until read. */
  read: boolean;
  /** BR-NOTIF-06 — Read-Acknowledged delivery state; escalation stops once acknowledged. */
  acknowledged: boolean;
}
