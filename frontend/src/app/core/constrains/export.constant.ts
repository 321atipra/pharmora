import { ExportButton } from '@/core/interface/common-export-config';

/** Export action ids emitted by `app-common-export`. */
export const ExportAction = {
  EXCEL: 'EXCEL',
  PDF: 'PDF',
  CSV: 'CSV',
  NEW: 'NEW',
} as const;

/**
 * Button colours — the SINGLE place to change export button colours.
 * Edit here once; every `<app-common-export>` across all screens updates.
 */
export const EXPORT_COLORS = {
  EXCEL: '#166534',
  PDF: '#b91c1c',
  CSV: '#14b8a6', // login/brand teal (--app-primary)
  NEW: '#166534',
} as const;

/** Default export set — Excel / PDF / CSV (matches the real MEDICO web app). */
export const EXPORT_BUTTONS: ExportButton[] = [
  {
    id: ExportAction.EXCEL,
    label: 'app.label.excel',
    icon: 'fa-solid fa-file-excel',
    color: EXPORT_COLORS.EXCEL,
  },
  {
    id: ExportAction.PDF,
    label: 'app.label.pdf',
    icon: 'fa-solid fa-file-pdf',
    color: EXPORT_COLORS.PDF,
  },
  {
    id: ExportAction.CSV,
    label: 'app.label.csv',
    icon: 'fa-solid fa-download',
    color: EXPORT_COLORS.CSV,
  },
  {
    id: ExportAction.NEW,
    label: 'app.label.new.button',
    icon: 'fa-solid fa-plus',
    color: EXPORT_COLORS.NEW,
  },
];

/** id → full button config, so a page can pass `[buttons]="['EXCEL', …]"`. */
export const EXPORT_BUTTON_MAP: Record<string, ExportButton> =
  Object.fromEntries(
    EXPORT_BUTTONS.map((b): [string, ExportButton] => [b.id, b]),
  );

/** Default button ids when a page doesn't pass `[buttons]`. */
export const DEFAULT_EXPORT_IDS: string[] = [
  ExportAction.EXCEL,
  ExportAction.PDF,
  ExportAction.CSV,
];
