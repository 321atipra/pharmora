/** Colour variant for a KPI card — matches the `.common-card` / `.icon` variants. */
export type StatVariant =
  | 'primary'
  | 'secondary'
  | 'info'
  | 'danger'
  | 'success'
  | 'accent'
  | 'premium'
  | 'warning';

/**
 * One summary/KPI card rendered by the shared `app-common-stats` component.
 * `label` is an i18n key; `value` is already-computed (number or preformatted
 * string). Set `currency: true` to prefix ₹ and format with 2 decimals.
 */
export interface StatCard {
  /** i18n key for the card caption (e.g. `app.label.total.medicines`). */
  label: string;
  /** Computed value shown in bold. */
  value: string | number;
  /** Icon class (e.g. `pi pi-box` or `fa-solid fa-capsules`). */
  icon: string;
  /** Colour variant — drives border + icon gradient + number colour. */
  variant: StatVariant;
  /** When true, render `value` as ₹ currency with 2 decimals. */
  currency?: boolean;
  /** Optional % change, shown as ▲/▼ under the value (green up, red down). */
  trend?: number;
  /** i18n key for the text after the trend, e.g. `app.label.vs.last.30.days`. */
  trendLabel?: string;
}
