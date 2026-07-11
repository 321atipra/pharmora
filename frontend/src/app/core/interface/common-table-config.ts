import { MenuItem } from 'primeng/api';

// Define ActionSeverity type based on your application's needs
export type ActionSeverity =
  | 'primary'
  | 'secondary'
  | 'success'
  | 'info'
  | 'warning'
  | 'help'
  | 'danger';

/**
 * Severity values accepted by PrimeNG's `p-button` (v19).
 * Used for table action buttons that bind `[severity]` directly.
 */
export type ButtonSeverity =
  | 'success'
  | 'info'
  | 'warn'
  | 'danger'
  | 'help'
  | 'primary'
  | 'secondary'
  | 'contrast';

/** View mode passed to `app-table-cell`. */
export type TableViewMode = 'DESKTOP' | 'MOBILE';

/** A single action button/menu rendered in a table row or config. */
export interface TableAction {
  icon: string;
  buttonId: string;
  tooltip?: string;
  size?: string;
  severity?: ButtonSeverity;
  class?: string;
  type?: 'BUTTON' | 'SPLIT_BUTTON';
  label?: string;
  badge?: number;
  badgeClass?: string;
  menuItems?: MenuItem[];
}

/** An item in the mobile card header (avatar / left / right fields). */
export interface MobileHeaderItem {
  key: string;
  position?: 'left' | 'right';
  class?: string;
}

/** One field inside a combined (multi-value) column. */
export interface CombinedColumnField {
  field: string;
  type?: 'icon' | 'label' | string;
  icon?: string;
  color?: string;
  text?: string;
}

/** Map of column key -> the fields combined under it. */
export type CombinedColumn = Record<string, CombinedColumnField[]>;

/** Column-value formatting groups (e.g. currency formatting). */
export interface FormattedColumns {
  currency?: string[];
}

/**
 * Subset of table configuration consumed by `app-table-cell`.
 * Both `CommonTableConfig` and the edit-table config satisfy this shape,
 * so a cell can be rendered from either table.
 */
export interface TableCellConfig {
  buttonColumnLink?: string[];
  notifyColumns?: string[];
  tagColumns?: string[];
  checkboxColumns?: string[];
  valueIcons?: string[];
  initialSortField?: string[];
  combinedColumns?: CombinedColumn[];
  formattedColumns?: FormattedColumns;
  iconToHeader?: Record<string, string>;
}

export interface CommonTableConfig extends TableCellConfig {
  tableId: string;
  dataKey: string;
  desktopColumns: Record<string, string>;
  mobileHeader?: MobileHeaderItem[];
  mobileSubHeader?: Record<string, string>;
  excludedColumns?: string[];
  notifyColumns?: string[];
  tagColumns?: string[];
  documentData?: unknown;
  actions?: TableAction[];
  hasAccordian: boolean;
  buttonColumnLink?: string[];
  colorColumns?: string;
  enableSelectAll?: boolean;
  showCheckbox?: boolean;

  iconToHeader?: Record<string, string>;
  combinedColumns?: CombinedColumn[];
  initialSortField?: string[];
  checkboxColumns?: string[];

  formattedColumns?: FormattedColumns;
  valueIcons?: string[];
  avatarKey?: string;
}

/** Theme colour set for one status tab (see `CommonTabViewComponent`). */
export interface StatusThemeColors {
  bg: string;
  border: string;
  text?: string;
  iconBg?: string;
  iconBgLight?: string;
  accent?: string;
  count?: string;
}

export interface StatusTheme {
  default: StatusThemeColors;
  active: { bg: string; border: string };
}

/** A tab shown by `CommonTabViewComponent`. */
export interface TabItem {
  value: number;
  theme: string;
  title?: string;
  subTitle?: string;
  icon?: string;
  background?: string;
  color?: string;
  notify?: boolean;
  notificationCount?: number;
  noTable?: boolean;
}
