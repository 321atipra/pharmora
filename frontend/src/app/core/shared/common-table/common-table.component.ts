import {
  ButtonSeverity,
  CombinedColumn,
  CombinedColumnField,
  CommonTableConfig,
  MobileHeaderItem,
  TableAction,
} from '@/core/interface/common-table-config';
import { NgClass, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  OnInit,
  Output,
  TemplateRef,
} from '@angular/core';
import { MenuItem } from 'primeng/api';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { ContextMenuModule } from 'primeng/contextmenu';
import { DataViewModule } from 'primeng/dataview';
import { MenuModule } from 'primeng/menu';
import { SplitButtonModule } from 'primeng/splitbutton';
import {
  TableLazyLoadEvent,
  TableModule,
  TableRowCollapseEvent,
  TableRowExpandEvent,
} from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { FileUploadModule } from 'primeng/fileupload';
import { CheckboxChangeEvent, CheckboxModule } from 'primeng/checkbox';
import { FormsModule } from '@angular/forms';
import { ActionConstant } from '@/core/constrains/action-constant';
import { getStatusColorClass } from '@/core/shared/utils/status-color.util';
import { AvatarModule } from 'primeng/avatar';
import { TableCellComponent } from '../table-cell/table-cell.component';
import { PaginatorModule } from 'primeng/paginator';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-common-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TableModule,
    NgClass,
    NgTemplateOutlet,
    RadioButtonModule,
    AvatarModule,
    PaginatorModule,
    TableCellComponent,
    ContextMenuModule,
    FormsModule,
    CheckboxModule,
    TagModule,
    BadgeModule,
    DataViewModule,
    MenuModule,
    ButtonModule,
    SplitButtonModule,
    TooltipModule,
    FileUploadModule,
    TranslatePipe,
  ],
  templateUrl: './common-table.component.html',
  styleUrl: './common-table.component.scss',
})
export class CommonTableComponent<T = any> implements OnInit {
  @Input() data: T[] = [];
  allData: Record<string, any>[] = [];
  @Input() totalRecords = 0;
  /** Show the paginator (default true); turn off for short preview tables. */
  @Input() paginator = true;
  @Input() config!: CommonTableConfig;
  @Input() rowClassFn?: (
    row: T,
  ) => string | string[] | { [klass: string]: boolean };
  rowsPerPageOptions: number[] = [5, 10, 20, 30];
  @Input() commentHistory: Record<string, any>[] = [];
  @Input() actionTemplate!: TemplateRef<unknown>;

  @Input() lazyLoadEvent: any = {
    first: 0,
    rows: 10,
    sortField: null,
    sortOrder: null,
  };

  isMobile = window.innerWidth <= 768;
  @Input() loading: boolean = false;
  selectedRows: T[] = [];
  selectedRow: T | null = null;

  @Output() rowRightClick = new EventEmitter<{
    originalEvent: Event;
    row: unknown;
  }>();
  @Output() lazyLoad = new EventEmitter<TableLazyLoadEvent>();
  @Output() actionClick = new EventEmitter<{
    action: string;
    row: T;
    rows: Record<string, any>[];
    target: unknown;
  }>();
  @Output() rowClick = new EventEmitter<unknown>();

  @Output() rowSelection = new EventEmitter<unknown>();

  expandedRows: { [key: string]: boolean } = {};

  menuItems: MenuItem[] = [];

  selectAll = false;

  sortField: string | null = null;
  sortOrder: number = 0;

  lastFirst = 0;
  lastRows = 10;
  lastSortField: string | null = null;
  lastSortOrder: number | null = null;

  activeKey: string | null = null;
  currentPage: number = 0;
  expandedValues: { [key: string]: boolean } = {};
  expansionOpenKeys: Set<string> = new Set();

  primaryField: MobileHeaderItem | null = null;
  secondaryField: MobileHeaderItem | null = null;
  rightMetaFields: MobileHeaderItem[] = [];
  avatarField: MobileHeaderItem | null = null;
  leftDisplayFields: MobileHeaderItem[] = [];
  rightDisplayFields: MobileHeaderItem[] = [];

  toggleValue(row: Record<string, any>, col: string, event: Event) {
    event.stopPropagation();
    const key = `${row[this.config.dataKey]}_${col}`;
    this.expandedValues[key] = !this.expandedValues[key];
  }

  isExpanded(row: Record<string, any>, col: string): boolean {
    const key = `${row[this.config.dataKey]}_${col}`;
    return !!this.expandedValues[key];
  }

  isLongValue(row: Record<string, any>, col: string): boolean {
    const value = this.getValue(row, col);
    let totalLength = 0;

    // Check if it's a combined multi-field column
    const combined = this.getCombinedColumn(col);
    if (combined) {
      combined.forEach((item: CombinedColumnField) => {
        const val = this.getValue(row, item.field);
        if (val) totalLength += val.toString().length;
      });
    } else if (value) {
      totalLength = value.toString().length;
    }

    // Only return true if content exceeds 80 characters
    return totalLength > 80;
  }

  ngOnInit() {
    this.prepareMobileHeader();
    if (this.isMobile) {
      this.lazyLoad.emit(this.lazyLoadEvent);
    }
  }

  onHeaderSort(field: string) {
    if (this.sortField === field) {
      this.sortOrder = this.sortOrder === 1 ? -1 : 1;
    } else {
      this.sortField = field;
      this.sortOrder = 1;
    }

    this.data = [...this.data].sort((a: T, b: T) => {
      const v1 = (a as Record<string, any>)[field];
      const v2 = (b as Record<string, any>)[field];

      if (v1 == null) return 1;
      if (v2 == null) return -1;

      if (typeof v1 === 'string' && typeof v2 === 'string') {
        return this.sortOrder === 1
          ? v1.localeCompare(v2)
          : v2.localeCompare(v1);
      }

      if (this.sortOrder === 1) {
        return v1 > v2 ? 1 : -1;
      } else {
        return v1 < v2 ? 1 : -1;
      }
    });
  }

  resetSorting() {
    this.sortField = null;
    this.sortOrder = 0;
  }

  @HostListener('window:resize', [])
  onResize() {
    this.isMobile = window.innerWidth <= 768;
  }

  onRowExpand(event: TableRowExpandEvent) {
    const key = event.data[this.config.dataKey];
    if (!this.config.hasAccordian) {
      return;
    }
    this.expandedRows = {};
    this.expandedRows[key] = true;
  }
  @Input() rowExpansionTemplate: TemplateRef<unknown> | null = null;

  onRowCollapse(event: TableRowCollapseEvent) {
    const key = event.data[this.config.dataKey];
    delete this.expandedRows[key];
  }

  get selectedCheckBox() {
    return this.data.filter((r) => (r as Record<string, any>)['_checked']);
  }

  onLazyLoad(event: TableLazyLoadEvent) {
    this.resetSorting();
    this.lazyLoad.emit(event);
  }

  onLinkClick(row: T, col: string, event: Event) {
    this.triggerAction(`LINK_CLICKED-${col}`, row, event);
  }

  triggerAction(action: string, row: T, target: unknown) {
    this.actionClick.emit({ action, row, rows: [], target: target });
  }

  getValue(obj: Record<string, any>, path: string) {
    return path.split('.').reduce((o, k) => o?.[k], obj);
  }

  get headers(): string[] {
    return Object.keys(this.config?.desktopColumns).filter(
      (key) => !this.config.excludedColumns?.includes(key),
    );
  }

  get mobileHeaders(): string[] {
    return this.config?.mobileSubHeader
      ? Object.keys(this.config.mobileSubHeader)
      : [];
  }

  get buttonColumnLink(): string[] {
    return this.config?.buttonColumnLink || [];
  }

  get notifyColumns(): string[] {
    return this.config?.notifyColumns || [];
  }

  get tagColumns(): string[] {
    return this.config?.tagColumns || [];
  }

  get hideActionColumn(): boolean {
    const hasRowActions = this.data?.some(
      (row) => ((row as Record<string, any>)?.['actions'] || []).length > 0,
    );
    const hasConfigActions = (this.config?.actions || []).length > 0;
    return !!hasRowActions || hasConfigActions;
  }

  getRowActions(row: T): any[] {
    const rowActions = (row as Record<string, any>)?.['actions'] || [];
    if (rowActions.length > 0) {
      return rowActions;
    }
    return this.config?.actions || [];
  }

  resolveSeverity(
    severity: string | undefined,
  ): ButtonSeverity | null | undefined {
    const allowed: ButtonSeverity[] = [
      'success',
      'info',
      'warn',
      'danger',
      'help',
      'primary',
      'secondary',
      'contrast',
    ];
    if (allowed.includes(severity as ButtonSeverity)) {
      return severity as ButtonSeverity;
    }
    return undefined;
  }

  onOpenActionMenu(row: T, action: TableAction, event: unknown) {
    if (!action.menuItems) {
      action.menuItems = [];
    }

    this.menuItems = action.menuItems.map((item: MenuItem) => {
      return {
        ...item,
        command: (event: unknown) => this.onMenuItemClick(item.id, row, event),
      } as MenuItem;
    });
  }

  trackByAction(index: number, item: TableAction) {
    return item.buttonId || index;
  }

  onMenuItemClick(action: any, row: T, event?: unknown) {
    this.actionClick.emit({ action, row, rows: [], target: event });
  }

  emitRightClick(event: { originalEvent: Event; row: unknown }) {
    this.rowRightClick.emit(event);
  }

  notificationCreatedEventHandler(event: unknown) {
    this.actionClick.emit({
      action: ActionConstant.NOTIFICATION_CREATED,
      row: event as T,
      rows: [],
      target: null,
    });
  }

  toggleSelectAll() {
    this.data.forEach(
      (row) => ((row as Record<string, any>)['_checked'] = this.selectAll),
    );
    this.actionClick.emit({
      action: ActionConstant.ROW_SELECTION,
      row: null as unknown as T,
      rows: this.data as unknown as Record<string, any>[],
      target: null,
    });
  }

  onRowCheckboxChange(row: T, event: CheckboxChangeEvent) {
    const checked = !!event.checked;

    if (!this.config.enableSelectAll) {
      const prevSelected = this.selectedRows[0];
      if (prevSelected && prevSelected !== row) {
        (prevSelected as Record<string, any>)['_checked'] = false;
      }
      this.selectedRows = checked ? [row] : [];
      this.actionClick.emit({
        action: ActionConstant.ROW_SELECTION,
        row: null as unknown as T,
        rows: this.selectedRows as unknown as Record<string, any>[],
        target: null,
      });
      return;
    }

    if (checked) {
      this.selectedRows = [...this.selectedRows, row];
    } else {
      this.selectedRows = this.selectedRows.filter((r) => r !== row);
    }

    this.actionClick.emit({
      action: ActionConstant.ROW_SELECTION,
      row: null as unknown as T,
      rows: this.selectedRows as unknown as Record<string, any>[],
      target: null,
    });
  }

  onRowSelect() {
    this.selectedRows = this.selectedRow ? [this.selectedRow] : [];
    this.actionClick.emit({
      action: ActionConstant.ROW_SELECTION,
      row: this.selectedRow as T,
      rows: this.selectedRows as unknown as Record<string, any>[],
      target: null,
    });
  }

  getInitials(value: string): string {
    if (!value) return '';
    return value
      .trim()
      .split(/\s+/)
      .map((word) => word.charAt(0).toUpperCase())
      .slice(0, 2)
      .join('');
  }

  getAvatarColorClass(row: Record<string, any>): string {
    const key = this.config?.avatarKey;
    const status = key
      ? row?.[key]
      : (['status', 'allottedstatus', 'workStatus', 'approvalStatus'] as const)
          .map((f) => row?.[f])
          .find((v) => v != null && v !== '');

    if (!status) return 'bg-blue-50 text-blue-600';

    return getStatusColorClass(status);
  }

  getAvatarLetter(row: Record<string, any>): string {
    let key = this.config.avatarKey;
    if (!key) {
      const nameFields = [
        'staffName',
        'createdName',
        'authorizedPerson',
        'businessName',
      ];
      key = nameFields.find((f) => row[f]) || this.avatarField?.key;
    }
    if (!key) return '?';
    const value = this.getValue(row, key);
    if (!value) return '?';
    const strVal = value.toString();
    if (/\d/.test(strVal) && !this.config.avatarKey) {
      const fallbackKey = ['staffName', 'createdName', 'authorizedPerson'].find(
        (f) => row[f],
      );
      if (fallbackKey)
        return row[fallbackKey].toString().charAt(0).toUpperCase();
    }
    return strVal.trim().charAt(0).toUpperCase();
  }

  getStatusSeverityClass(status: string): string {
    return getStatusColorClass(status);
  }

  getCombinedColumn(col: string): CombinedColumnField[] | null {
    return (
      this.config.combinedColumns?.find((c: CombinedColumn) => c[col])?.[col] ??
      null
    );
  }

  formatValue(col: string, value: unknown): string {
    if (value === null || value === undefined) return '-';
    if (this.config.formattedColumns?.currency?.includes(col)) {
      return new Intl.NumberFormat('en-IN').format(value as number);
    }
    return value as string;
  }

  trackByDpr(index: number, row: Record<string, any>) {
    return row[this.config.dataKey];
  }

  onPageChange(event: any) {
    this.lazyLoadEvent = event;
    this.currentPage = event.page;
    this.activeKey = null;
    this.onLazyLoad(this.lazyLoadEvent);
  }

  handleActionClick(event: any) {
    this.actionClick.emit(event);
  }

  toggleCard(i: number) {
    const key = `${this.currentPage}_${i}`;
    if (this.activeKey === key) {
      this.activeKey = null;
      this.expansionOpenKeys.delete(key);
    } else {
      this.activeKey = key;
    }
  }

  toggleExpansion(i: number, event: Event) {
    event.stopPropagation();
    const key = `${this.currentPage}_${i}`;
    if (this.expansionOpenKeys.has(key)) {
      this.expansionOpenKeys.delete(key);
    } else {
      this.expansionOpenKeys.add(key);
    }
  }

  prepareMobileHeader() {
    const header = this.config?.mobileHeader || [];
    const leftItems = header.filter((h) => h.position === 'left');
    const rightItems = header.filter((h) => h.position === 'right');
    this.avatarField = leftItems[0] || null;
    this.leftDisplayFields = leftItems;
    this.rightDisplayFields = rightItems.slice(0, 2);
  }

  get rows(): number {
    return this.lazyLoadEvent?.rows || 10;
  }

  get first(): number {
    return this.lazyLoadEvent?.first || 0;
  }
}
