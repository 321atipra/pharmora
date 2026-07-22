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
import { SalesReturnService } from '@/core/service/sales-return.service';
import { SalesReturn } from '@/core/interface/sales-return.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { SalesReturnReasonConstant } from '@/core/constrains/sales-return.constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

@Component({
  selector: 'app-sales-return-list',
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
  templateUrl: './sales-return-list.component.html',
  styleUrl: './sales-return-list.component.scss',
})
export class SalesReturnListComponent {
  private readonly service = inject(SalesReturnService);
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

  readonly reasonOptions: SelectOption[] = [
    { label: 'Damaged', value: SalesReturnReasonConstant.DAMAGED },
    { label: 'Expired', value: SalesReturnReasonConstant.EXPIRED },
    { label: 'Wrong Item', value: SalesReturnReasonConstant.WRONG_ITEM },
    {
      label: 'Customer Changed Mind',
      value: SalesReturnReasonConstant.CUSTOMER_CHANGED_MIND,
    },
    {
      label: 'Adverse Reaction',
      value: SalesReturnReasonConstant.ADVERSE_REACTION,
    },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Pending Approval', value: StatusConstant.PENDING_APPROVAL },
    { label: 'Approved', value: StatusConstant.APPROVED },
    { label: 'Rejected', value: StatusConstant.REJECTED },
    { label: 'Completed', value: StatusConstant.COMPLETED },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchReturn: '',
    searchInvoice: '',
    selectedReason: null,
    selectedStatus: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchReturn',
      label: 'app.label.return.number',
      type: 'text',
      placeholder: 'app.placeholder.return.number',
    },
    {
      key: 'searchInvoice',
      label: 'app.label.invoice',
      type: 'text',
      placeholder: 'app.placeholder.invoice.no',
    },
    {
      key: 'selectedReason',
      label: 'app.label.reason.code',
      type: 'select',
      placeholder: 'app.placeholder.reason.code',
      options: this.reasonOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  private readonly datePipe = new DatePipe('en-US');

  readonly returns = signal<SalesReturn[]>(this.service.getAll());

  readonly SALES_RETURN_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'sales-return-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      returnNumber: 'app.label.return.number',
      invoiceNo: 'app.label.invoice',
      customerName: 'app.title.customer',
      returnDateDisplay: 'app.label.return.date',
      reasonCode: 'app.label.reason.code',
      refundMode: 'app.label.refund.mode',
      refundAmount: 'app.label.refund.amount',
      creditNoteNo: 'app.label.credit.note.no',
      status: 'app.label.status',
    },
    tagColumns: ['reasonCode', 'status'],
    formattedColumns: { currency: ['refundAmount'] },
    avatarKey: 'returnNumber',
    mobileHeader: [
      { key: 'returnNumber', position: 'left' },
      { key: 'customerName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      invoiceNo: 'app.label.invoice',
      returnDateDisplay: 'app.label.return.date',
      reasonCode: 'app.label.reason.code',
      refundMode: 'app.label.refund.mode',
      refundAmount: 'app.label.refund.amount',
      creditNoteNo: 'app.label.credit.note.no',
    },
  };

  readonly tableRows = computed(() =>
    this.returns().map((row) => ({
      ...row,
      returnDateDisplay: this.datePipe.transform(row.returnDate, 'dd-MMM-yyyy'),
      actions: this.actionsFor(row),
    })),
  );

  private actionsFor(row: SalesReturn): TableAction[] {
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

  handleAction(event: { action: string; row: SalesReturn }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.editReturn(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  private refresh(): void {
    this.returns.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: SalesReturn[]): SalesReturn[] {
    const rn = ((this.filters['searchReturn'] as string) || '')
      .trim()
      .toLowerCase();
    const inv = ((this.filters['searchInvoice'] as string) || '')
      .trim()
      .toLowerCase();
    const reason = (this.filters['selectedReason'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((r) => {
      if (rn && !r.returnNumber.toLowerCase().includes(rn)) return false;
      if (inv && !r.invoiceNo.toLowerCase().includes(inv)) return false;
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
    this.router.navigate(['/sales-return/create']);
  }

  editReturn(row: SalesReturn): void {
    this.router.navigate(['/sales-return/edit', row.id]);
  }

  canDelete(row: SalesReturn): boolean {
    return (
      row.status === StatusConstant.PENDING_APPROVAL ||
      row.status === StatusConstant.REJECTED
    );
  }

  confirmRemove(row: SalesReturn): void {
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

  private remove(row: SalesReturn): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.sales.return'),
      detail: this.translate.instant('app.label.sales.return.deleted'),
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
