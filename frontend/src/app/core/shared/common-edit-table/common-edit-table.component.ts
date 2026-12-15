import { DatePipe, formatNumber, NgClass, TitleCasePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DataViewModule } from 'primeng/dataview';
import { FileUploadModule } from 'primeng/fileupload';
import { InputTextModule } from 'primeng/inputtext';
import { Table, TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';
import { TableCellComponent } from '../table-cell/table-cell.component';
import { WrapSelectComponent } from '../wrap-select/wrap-select.component';
import { TranslatePipe } from '@ngx-translate/core';
import { WrapDatepickerComponent } from '../wrap-datepicker/wrap-datepicker.component';
import { ActionConstant } from '@/core/constrains/action-constant';

@Component({
  selector: 'app-common-edit-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TableModule,
    NgClass,
    TagModule,
    TitleCasePipe,
    DatePipe,
    BadgeModule,
    TranslatePipe,
    WrapDatepickerComponent,
    DataViewModule,
    FileUploadModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
    TooltipModule,
    WrapSelectComponent,
    TableCellComponent,
  ],
  templateUrl: './common-edit-table.component.html',
  styleUrl: './common-edit-table.component.scss',
  providers: [DatePipe],
})
export class CommonEditTableComponent<T = any> {
  /** Currency cell text, e.g. "₹ 1,234.50" ("-" when empty). */
  amount(value: unknown): string {
    if (value === null || value === undefined || value === '') return '-';
    return '₹ ' + formatNumber(Number(value), 'en-US', '1.2-2');
  }

  @Input() editMode: boolean = true;
  @Input() data: T[] = [];
  @Input() totalRecords = 0;
  @Input() config!: any;
  @Input() parentData: any;
  @Output() actionClick = new EventEmitter<{
    action: string;
    row: T;
    parentData: any;
    rowKey?: unknown;
    selectedRows?: Record<string, any>[];
  }>();
  @Output() fileSelected = new EventEmitter<{
    row: Record<string, any>;
    field: string;
    file: File;
  }>();
  @Output() view = new EventEmitter<unknown>();
  @Output() valueChanged = new EventEmitter<{
    row: Record<string, any>;
    field: string;
    parentData: any;
  }>();
  @ViewChild('dt') table!: Table;
  isMobile: boolean = window.innerWidth <= 768;

  editingRows: { [key: string]: boolean } = {};
  clonedRows: { [key: string]: T } = {};
  selectedRows: T[] = [];
  manualSave: boolean = false;

  @HostListener('window:resize', [])
  onResize() {
    this.isMobile = window.innerWidth <= 768;
  }

  onRowEditInit(rowData: T) {
    const record = rowData as Record<string, any>;
    const key = record[this.config.dataKey];
    this.config.columns.forEach((col: any) => {
      if (col.type === 'datePicker' && typeof record[col.field] === 'string') {
        record[col.field] = new Date(record[col.field]);
      }
    });
    // Clone original row for cancel
    this.clonedRows[key] = structuredClone(rowData);
    // Mark row as editing (used by mobile)
    this.editingRows[key] = true;

    // Notify parent (desktop + mobile)
    this.actionClick.emit({
      action: ActionConstant.EDIT_INIT,
      row: rowData,
      parentData: this.parentData,
    });
  }
  private formatDate(date: Date): string {
    const d = date.getDate().toString().padStart(2, '0');
    const m = date.toLocaleString('en-US', { month: 'short' });
    const y = date.getFullYear();
    return `${d}-${m}-${y}`;
  }

  onRowEditSave(rowData: T) {
    const key = (rowData as Record<string, any>)[this.config.dataKey];
    if (!this.config?.manualSave) {
      delete this.editingRows[key];
      delete this.clonedRows[key];
    }

    this.actionClick.emit({
      action: ActionConstant.SAVE_INIT,
      row: rowData,
      parentData: this.parentData,
      rowKey: key,
    });
  }

  onRowEditCancel(rowData: T) {
    const key = (rowData as Record<string, any>)[this.config.dataKey];

    const cloned = this.clonedRows[key];
    if (cloned) {
      // Restore original data
      Object.assign(
        rowData as Record<string, any>,
        cloned as Record<string, any>,
      );
    }

    // Clear edit state
    delete this.editingRows[key];
    delete this.clonedRows[key];

    this.actionClick.emit({
      action: ActionConstant.CANCEL_INIT,
      row: rowData,
      parentData: this.parentData,
    });
  }
  onActionClick(action: string, row: T) {
    this.actionClick.emit({
      action,
      row,
      parentData: this.parentData,
    });
  }

  get headers(): string[] {
    return Object.keys(this.config?.columns).filter(
      (key) => !this.config.excludedColumns?.includes(key),
    );
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'COMPLETED':
        return 'status-badge status-completed';
      case 'IN_PROGRESS':
        return 'status-badge status-progress';
      default:
        return 'status-badge status-upcoming';
    }
  }

  onNativeFileUpload(event: Event, row: Record<string, any>, field: string) {
    const input = event.target as HTMLInputElement;
    const files: File[] = Array.from(input.files || []);
    if (!files.length) return;
    files.forEach((file) => this.fileSelected.emit({ row, field, file }));
    const first = files[0];
    row[field] = {
      name: first.name,
      type: first.type,
      url: URL.createObjectURL(first),
    };
  }

  previewFile(file: { url?: string } | null | undefined) {
    if (file?.url) {
      window.open(file.url, '_blank');
    }
  }

  checkSubletAndOtherChanged(row: T, column: string) {
    return (
      column === 'pourGrid' &&
      (row as Record<string, any>)?.['hasSublet'] === true
    );
  }

  checkNotValidSublet(row: T, column: string) {
    if (
      column == 'subletWorkerExpenseLimit' &&
      (row as Record<string, any>)?.['pourNumber'] != 0
    )
      return true;
    return false;
  }

  onValueChange(row: Record<string, any>, field: string) {
    this.valueChanged.emit({ row, field, parentData: this.parentData });
  }
  isLocked(row: Record<string, any>): boolean {
    if (this.config.lockField && this.config.lockedStatuses) {
      const value = row?.[this.config.lockField];
      return this.config.lockedStatuses.includes(value);
    }
    return false;
  }

  onView(row: Record<string, any>): void {
    this.view.emit(row);
  }

  isRowSelected(row: T): boolean {
    const key = (row as Record<string, any>)[this.config.dataKey];
    return this.selectedRows.some(
      (r) => (r as Record<string, any>)[this.config.dataKey] === key,
    );
  }

  toggleRowSelection(row: T, checked: boolean) {
    const key = (row as Record<string, any>)[this.config.dataKey];
    if (checked) {
      if (!this.isRowSelected(row))
        this.selectedRows = [...this.selectedRows, row];
    } else {
      this.selectedRows = this.selectedRows.filter(
        (r) => (r as Record<string, any>)[this.config.dataKey] !== key,
      );
    }
    this.actionClick.emit({
      action: ActionConstant.ROW_SELECTION,
      row: row,
      parentData: this.parentData,
      selectedRows: this.selectedRows as unknown as Record<string, any>[],
    });
  }

  isAllSelected(): boolean {
    return (
      this.data?.length > 0 && this.data.every((row) => this.isRowSelected(row))
    );
  }

  toggleSelectAll(checked: boolean) {
    this.selectedRows = checked ? [...this.data] : [];
    this.actionClick.emit({
      action: ActionConstant.ROW_SELECTION,
      row: null as unknown as T,
      parentData: this.parentData,
      selectedRows: this.selectedRows as unknown as Record<string, any>[],
    });
  }

  getDropdownLabel(options: any[], value: unknown): string {
    if (!options || !value) return '-';

    const found = options.find((o) => o.value === value);
    return found ? found.label : '-';
  }

  onNotifyFromCell(event: { action: string; row: Record<string, any> }) {
    this.actionClick.emit({
      action: event.action,
      row: event.row as unknown as T,
      parentData: this.parentData,
    });
  }

  closeRow(rowData: Record<string, any>) {
    const key = rowData[this.config.dataKey];

    // PrimeNG control
    this.table.editingRowKeys = {
      ...this.table.editingRowKeys,
      [key]: false,
    };

    // local control
    delete this.editingRows[key];
    delete this.clonedRows[key];
  }
}
