import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, NgClass } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import {
  CommonTableConfig,
  TableAction,
} from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { PurchaseReturnService } from '@/core/service/purchase-return.service';
import { PurchaseReturn } from '@/core/interface/purchase-return.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { PurchaseReturnReason } from '@/core/constrains/purchase-return.constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

@Component({
  selector: 'app-purchase-return-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    ButtonModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    NgClass,
  ],
  templateUrl: './purchase-return-list.component.html',
  styleUrl: './purchase-return-list.component.scss',
})
export class PurchaseReturnListComponent {
  private readonly service = inject(PurchaseReturnService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [
    ExportAction.EXCEL,
    ExportAction.PDF,
    ExportAction.CSV,
    ExportAction.NEW,
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchReturn: '',
    selectedSupplier: null,
    selectedReason: null,
    selectedStatus: null,
  };

  readonly supplierOptions: SelectOption[] = this.buildSupplierOptions();
  readonly reasonOptions: SelectOption[] = [
    { label: 'Expired', value: PurchaseReturnReason.EXPIRED },
    { label: 'Damaged', value: PurchaseReturnReason.DAMAGED },
    { label: 'Near Expiry', value: PurchaseReturnReason.NEAR_EXPIRY },
    { label: 'Wrong Supply', value: PurchaseReturnReason.WRONG_SUPPLY },
    { label: 'Overstock', value: PurchaseReturnReason.OVERSTOCK },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Draft', value: StatusConstant.DRAFT },
    { label: 'Pending Approval', value: StatusConstant.PENDING_APPROVAL },
    { label: 'Approved', value: StatusConstant.APPROVED },
    { label: 'Completed', value: StatusConstant.COMPLETED },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchReturn',
      label: 'app.label.return.number',
      type: 'text',
      placeholder: 'app.placeholder.return.number',
      colClass: 'col-12 md:col-3',
    },
    {
      key: 'selectedSupplier',
      label: 'app.label.supplier',
      type: 'select',
      placeholder: 'app.placeholder.supplier',
      options: this.supplierOptions,
      colClass: 'col-12 md:col-3',
    },
    {
      key: 'selectedReason',
      label: 'app.label.reason.code',
      type: 'select',
      placeholder: 'app.placeholder.reason.code',
      options: this.reasonOptions,
      colClass: 'col-12 md:col-3',
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
      colClass: 'col-12 md:col-3',
    },
  ];

  private readonly datePipe = new DatePipe('en-US');

  readonly returns = signal<PurchaseReturn[]>(this.service.getAll());

  readonly PURCHASE_RETURN_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'purchase-return-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      returnNumber: 'app.label.return.number',
      supplierName: 'app.label.supplier',
      returnDateDisplay: 'app.label.return.date',
      reasonCode: 'app.label.reason.code',
      debitNoteNo: 'app.label.debit.note.no',
      total: 'app.label.total',
      status: 'app.label.status',
    },
    tagColumns: ['reasonCode', 'status'],
    formattedColumns: { currency: ['total'] },
    avatarKey: 'returnNumber',
    mobileHeader: [
      { key: 'returnNumber', position: 'left' },
      { key: 'supplierName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      returnDateDisplay: 'app.label.return.date',
      reasonCode: 'app.label.reason.code',
      debitNoteNo: 'app.label.debit.note.no',
      total: 'app.label.total',
    },
  };

  readonly tableRows = computed(() =>
    this.returns().map((row) => ({
      ...row,
      returnDateDisplay: this.datePipe.transform(row.returnDate, 'dd-MMM-yyyy'),
      actions: this.actionsFor(row),
    })),
  );

  private actionsFor(row: PurchaseReturn): TableAction[] {
    const actions: TableAction[] = [
      {
        buttonId: ActionConstant.EDIT,
        icon: 'pi pi-pencil',
        severity: 'info',
        tooltip: 'Edit',
        type: 'BUTTON',
      },
    ];
    if (this.canDelete(row)) {
      actions.push({
        buttonId: ActionConstant.DELETE,
        icon: 'pi pi-trash',
        severity: 'danger',
        tooltip: 'Delete',
        type: 'BUTTON',
      });
    }
    return actions;
  }

  handleAction(event: { action: string; row: PurchaseReturn }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.editReturn(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  private buildSupplierOptions(): SelectOption[] {
    const names = Array.from(
      new Set(this.service.getAll().map((r) => r.supplierName)),
    ).sort();
    return names.map((name) => ({ label: name, value: name }));
  }

  private refresh(): void {
    this.returns.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: PurchaseReturn[]): PurchaseReturn[] {
    const num = ((this.filters['searchReturn'] as string) || '')
      .trim()
      .toLowerCase();
    const supplier =
      (this.filters['selectedSupplier'] as string | null) ?? null;
    const reason = (this.filters['selectedReason'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((r) => {
      if (
        num &&
        !r.returnNumber.toLowerCase().includes(num) &&
        !r.debitNoteNo.toLowerCase().includes(num)
      )
        return false;
      if (supplier && r.supplierName !== supplier) return false;
      if (reason && r.reasonCode !== reason) return false;
      if (status && r.status !== status) return false;
      return true;
    });
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.refresh();
  }

  addReturn(): void {
    this.router.navigate(['/purchase-return/create']);
  }

  editReturn(row: PurchaseReturn): void {
    this.router.navigate(['/purchase-return/edit', row.id]);
  }

  canDelete(row: PurchaseReturn): boolean {
    return row.status === StatusConstant.DRAFT;
  }

  confirmRemove(row: PurchaseReturn): void {
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: this.translate.instant('app.error.delete.confirm'),
          submitButton: this.translate.instant('app.label.delete'),
          submitIcon: 'pi pi-trash',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.remove(row),
    );
  }

  private remove(row: PurchaseReturn): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.purchase.return'),
      detail: this.translate.instant('app.label.return.deleted'),
    });
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addReturn();
      return;
    }
    this.notify();
  }

  private notify(): void {
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.label.export'),
      detail: this.translate.instant('app.label.backend.pending'),
    });
  }
}
