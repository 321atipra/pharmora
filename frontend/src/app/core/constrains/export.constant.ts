import { ExportButton } from '@/core/interface/common-export-config';

/** Export action ids emitted by `app-common-export`. */
export const ExportAction = {
  EXCEL: 'EXCEL',
  PDF: 'PDF',
  CSV: 'CSV',
  NEW: 'NEW',
  LEDGER: 'LEDGER',
  NEW_PO: 'NEW_PO',
  GRN: 'GRN',
  THREE_WAY_MATCH: 'THREE_WAY_MATCH',
  MARK_ALL_READ: 'MARK_ALL_READ',
  POST_PAYABLE: 'POST_PAYABLE',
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
  LEDGER: '#64748b', // muted slate (--app-text-muted)
  NEW_PO: '#166534', // same green as NEW
  GRN: '#64748b', // muted slate (secondary action)
  THREE_WAY_MATCH: '#64748b',
  MARK_ALL_READ: '#64748b',
  POST_PAYABLE: '#166534', // commit/create-type action (same green as NEW)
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
  {
    id: ExportAction.LEDGER,
    label: 'app.label.ledger',
    icon: 'fa-solid fa-book',
    color: EXPORT_COLORS.LEDGER,
  },
  {
    id: ExportAction.GRN,
    label: 'app.label.goods.receipt',
    icon: 'fa-solid fa-box',
    color: EXPORT_COLORS.GRN,
  },
  {
    id: ExportAction.THREE_WAY_MATCH,
    label: 'app.label.three.way.match',
    icon: 'fa-solid fa-square-check',
    color: EXPORT_COLORS.THREE_WAY_MATCH,
  },
  {
    id: ExportAction.NEW_PO,
    label: 'app.label.new.po',
    icon: 'fa-solid fa-plus',
    color: EXPORT_COLORS.NEW_PO,
  },
  {
    id: ExportAction.MARK_ALL_READ,
    label: 'app.label.mark.all.read',
    icon: 'fa-solid fa-circle-check',
    color: EXPORT_COLORS.MARK_ALL_READ,
  },
  {
    id: ExportAction.POST_PAYABLE,
    label: 'app.label.post.payable',
    icon: 'fa-solid fa-wallet',
    color: EXPORT_COLORS.POST_PAYABLE,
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
