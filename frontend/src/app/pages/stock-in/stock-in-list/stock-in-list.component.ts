import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StockIn } from '@/core/interface/stock-in.interface';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { StockInService } from '@/core/service/stock-in.service';
import { SupplierService } from '@/core/service/supplier.service';
import { LayoutService } from '@/layout/service/layout.service';

/** A receipt plus the flat values the table shows. */
interface StockInRow extends StockIn {
  lineCount: number;
  invoiceTotal: number;
  amountPaid: number;
  balanceDue: number;
  paymentStatus: string;
}

/** Stock-In list — supplier goods receipts, drafts and posted (BRD 6.2 / 6.4). */
@Component({
  selector: 'app-stock-in-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    TranslatePipe,
    ToastModule,
    BreadcrumbsComponent,
    CommonStatsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
  ],
  templateUrl: './stock-in-list.component.html',
  styleUrl: './stock-in-list.component.scss',
})
export class StockInListComponent {
  private readonly service = inject(StockInService);
  private readonly supplierService = inject(SupplierService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  readonly buttons = [ExportAction.EXCEL, ExportAction.PDF, ExportAction.CSV, ExportAction.NEW];

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  filters: Record<string, unknown> = {
    searchText: '',
    selectedSupplier: null,
    selectedStatus: null,
    selectedPayment: null,
  };

  readonly supplierOptions: SelectOption<number>[] = this.supplierService
    .getAll()
    .map((s) => ({ label: s.name, value: s.id }));
  readonly statusOptions: SelectOption[] = [
    { label: 'Draft', value: 'Draft' },
    { label: 'Posted', value: 'Posted' },
  ];
  readonly paymentOptions: SelectOption[] = [
    { label: 'Unpaid', value: 'Unpaid' },
    { label: 'Partially Paid', value: 'Partially Paid' },
    { label: 'Paid', value: 'Paid' },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchText',
      label: 'app.label.grn.or.invoice',
      type: 'text',
      placeholder: 'app.placeholder.grn.or.invoice',
    },
    {
      key: 'selectedSupplier',
      label: 'app.label.supplier',
      type: 'select',
      placeholder: 'app.placeholder.supplier',
      options: this.supplierOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
    {
      key: 'selectedPayment',
      label: 'app.label.payment.status',
      type: 'select',
      placeholder: 'app.placeholder.payment.status',
      options: this.paymentOptions,
    },
  ];

  readonly TABLE_CONFIG: CommonTableConfig = {
    tableId: 'stock-in-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      grnNumber: 'app.label.grn.number',
      supplierName: 'app.label.supplier',
      invoiceNo: 'app.label.supplier.invoice.no',
      invoiceDate: 'app.label.invoice.date',
      receivedDate: 'app.label.received.date',
      lineCount: 'app.label.medicines',
      invoiceTotal: 'app.label.invoice.total',
      balanceDue: 'app.label.balance.due',
      paymentStatus: 'app.label.payment.status',
      status: 'app.label.status',
    },
    tagColumns: ['paymentStatus', 'status'],
    formattedColumns: { currency: ['invoiceTotal', 'balanceDue'] },
    avatarKey: 'supplierName',
    mobileHeader: [
      { key: 'grnNumber', position: 'left' },
      { key: 'supplierName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      invoiceNo: 'app.label.supplier.invoice.no',
      receivedDate: 'app.label.received.date',
      invoiceTotal: 'app.label.invoice.total',
      balanceDue: 'app.label.balance.due',
      paymentStatus: 'app.label.payment.status',
    },
    actions: [
      {
        buttonId: ActionConstant.EDIT,
        icon: 'pi pi-eye',
        severity: 'info',
        tooltip: 'Open',
        type: 'BUTTON',
      },
      {
        buttonId: ActionConstant.DELETE,
        icon: 'pi pi-trash',
        severity: 'danger',
        tooltip: 'Delete draft',
        type: 'BUTTON',
      },
    ],
  };

  private readonly allRows = signal<StockInRow[]>(this.toRows(this.service.getAll()));
  readonly rows = signal<StockInRow[]>(this.allRows());
  readonly loading = signal(false);

  readonly stats = computed<StatCard[]>(() => {
    const rows = this.allRows();
    const posted = rows.filter((r) => r.status === 'Posted');
    return [
      { label: 'app.label.stock.in.receipts', value: posted.length, icon: 'pi pi-truck', variant: 'primary' },
      { label: 'app.label.drafts', value: rows.length - posted.length, icon: 'pi pi-file-edit', variant: 'warning' },
      {
        label: 'app.label.purchase.value',
        value: posted.reduce((s, r) => s + r.invoiceTotal, 0),
        icon: 'pi pi-indian-rupee',
        variant: 'success',
        currency: true,
      },
      {
        label: 'app.label.balance.due',
        value: posted.reduce((s, r) => s + r.balanceDue, 0),
        icon: 'pi pi-wallet',
        variant: 'danger',
        currency: true,
      },
    ];
  });

  private toRows(items: StockIn[]): StockInRow[] {
    return [...items]
      .sort((a, b) => b.id - a.id)
      .map((s) => ({
        ...s,
        lineCount: s.lines.length,
        invoiceTotal: s.summary.invoiceTotal,
        amountPaid: s.summary.amountPaid,
        balanceDue: s.summary.balanceDue,
        paymentStatus: s.summary.paymentStatus,
      }));
  }

  private refresh(): void {
    this.loading.set(true);
    const all = this.toRows(this.service.getAll());
    this.allRows.set(all);
    setTimeout(() => {
      this.rows.set(this.applyFilters(all));
      this.loading.set(false);
    }, 300);
  }

  private applyFilters(rows: StockInRow[]): StockInRow[] {
    const text = ((this.filters['searchText'] as string) || '').trim().toLowerCase();
    const supplier = (this.filters['selectedSupplier'] as number | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    const payment = (this.filters['selectedPayment'] as string | null) ?? null;
    return rows.filter(
      (r) =>
        (!text || r.grnNumber.toLowerCase().includes(text) || r.invoiceNo.toLowerCase().includes(text)) &&
        (supplier === null || r.supplierId === supplier) &&
        (!status || r.status === status) &&
        (!payment || r.paymentStatus === payment),
    );
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    this.refresh();
  }

  handleAction(event: { action: string; row: StockInRow }): void {
    if (event.action === ActionConstant.EDIT) {
      this.router.navigate(['/stock-in/edit', event.row.id]);
    } else if (event.action === ActionConstant.DELETE) {
      this.confirmDelete(event.row);
    }
  }

  private confirmDelete(row: StockInRow): void {
    // BRD 7.1 — a posted receipt is corrected by a return or stock adjustment
    if (row.status === 'Posted') {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.stock.in'),
        detail: this.translate.instant('app.error.stock.in.posted.delete'),
      });
      return;
    }
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
          message: this.translate.instant('app.label.stock.in.delete.confirm', { grn: row.grnNumber }),
          submitButton: this.translate.instant('app.label.delete'),
          submitIcon: 'pi pi-trash',
          image: 'assets/images/delete.svg',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => {
        this.service.delete(row.id);
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.stock.in'),
          detail: this.translate.instant('app.label.stock.in.deleted', { grn: row.grnNumber }),
        });
      },
    );
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.router.navigate(['/stock-in/create']);
      return;
    }
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.label.export'),
      detail: this.translate.instant('app.label.backend.pending'),
    });
  }
}
