import {
  ChangeDetectionStrategy,
  Component,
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
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { SalesService } from '@/core/service/sales.service';
import { SalesInvoice } from '@/core/interface/sales.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import {
  InvoiceStatus,
  PaymentModeConstant,
} from '@/core/constrains/sales.constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

type InvoiceRow = SalesInvoice & {
  itemCount: number;
  invoiceDateDisplay: string | null;
};

@Component({
  selector: 'app-invoice-list',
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
  templateUrl: './invoice-list.component.html',
  styleUrl: './invoice-list.component.scss',
})
export class InvoiceListComponent {
  private readonly service = inject(SalesService);
  private readonly router = inject(Router);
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

  readonly paymentModeOptions: SelectOption[] = [
    { label: 'Cash', value: PaymentModeConstant.CASH },
    { label: 'Card', value: PaymentModeConstant.CARD },
    { label: 'UPI', value: PaymentModeConstant.UPI },
    { label: 'Credit', value: PaymentModeConstant.CREDIT },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Paid', value: InvoiceStatus.PAID },
    { label: 'Credit', value: InvoiceStatus.CREDIT },
    { label: 'Held', value: InvoiceStatus.HELD },
    { label: 'Cancelled', value: InvoiceStatus.CANCELLED },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchInvoice: '',
    searchCustomer: '',
    selectedPaymentMode: null,
    selectedStatus: null,
    fromDate: null,
    toDate: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchInvoice',
      label: 'app.label.invoice',
      type: 'text',
      placeholder: 'app.placeholder.invoice.no',
    },
    {
      key: 'searchCustomer',
      label: 'app.title.customer',
      type: 'text',
      placeholder: 'app.placeholder.customer.name',
    },
    {
      key: 'selectedPaymentMode',
      label: 'app.label.payment.mode',
      type: 'select',
      placeholder: 'app.placeholder.payment.mode',
      options: this.paymentModeOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
    {
      key: 'fromDate',
      label: 'app.label.from.date',
      type: 'date',
      placeholder: 'app.placeholder.from.date',
    },
    {
      key: 'toDate',
      label: 'app.label.to.date',
      type: 'date',
      placeholder: 'app.placeholder.to.date',
    },
  ];

  private readonly datePipe = new DatePipe('en-US');

  readonly invoices = signal<InvoiceRow[]>(this.toRows(this.service.getAll()));

  readonly INVOICE_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'invoice-list-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      invoiceNumber: 'app.label.invoice',
      invoiceDateDisplay: 'app.label.date',
      customerName: 'app.title.customer',
      itemCount: 'app.label.items',
      grandTotal: 'app.label.grand.total',
      paymentMode: 'app.label.payment.mode',
      status: 'app.label.status',
    },
    tagColumns: ['paymentMode', 'status'],
    formattedColumns: { currency: ['grandTotal'] },
    avatarKey: 'invoiceNumber',
    mobileHeader: [
      { key: 'invoiceNumber', position: 'left' },
      { key: 'customerName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      invoiceDateDisplay: 'app.label.date',
      itemCount: 'app.label.items',
      grandTotal: 'app.label.grand.total',
      paymentMode: 'app.label.payment.mode',
    },
    actions: [
      {
        buttonId: ActionConstant.VIEW,
        icon: 'pi pi-eye',
        severity: 'info',
        tooltip: 'View',
        type: 'BUTTON',
      },
    ],
  };

  private toRows(rows: SalesInvoice[]): InvoiceRow[] {
    return rows.map((r) => ({
      ...r,
      itemCount: r.items.reduce((s, i) => s + i.qty, 0),
      invoiceDateDisplay: this.datePipe.transform(r.invoiceDate, 'dd-MMM-yyyy'),
    }));
  }

  private refresh(): void {
    this.invoices.set(this.toRows(this.applyFilters(this.service.getAll())));
  }

  handleAction(event: { action: string; row: InvoiceRow }): void {
    if (event.action === ActionConstant.VIEW) {
      this.viewInvoice(event.row);
    }
  }

  private applyFilters(rows: SalesInvoice[]): SalesInvoice[] {
    const inv = ((this.filters['searchInvoice'] as string) || '')
      .trim()
      .toLowerCase();
    const cust = ((this.filters['searchCustomer'] as string) || '')
      .trim()
      .toLowerCase();
    const paymentMode =
      (this.filters['selectedPaymentMode'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    const fromDate = this.filters['fromDate'] as Date | null;
    const toDate = this.filters['toDate'] as Date | null;
    const from = fromDate ? fromDate.getTime() : null;
    const to = toDate ? toDate.getTime() : null;
    return rows.filter((r) => {
      if (inv && !r.invoiceNumber.toLowerCase().includes(inv)) return false;
      if (cust && !r.customerName.toLowerCase().includes(cust)) return false;
      if (paymentMode && r.paymentMode !== paymentMode) return false;
      if (status && r.status !== status) return false;
      const time = new Date(r.invoiceDate).getTime();
      if (from !== null && time < from) return false;
      if (to !== null && time > to) return false;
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

  newSale(): void {
    this.router.navigate(['/sales/pos']);
  }

  viewInvoice(row: InvoiceRow): void {
    this.router.navigate(['/sales/view', row.id]);
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.newSale();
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
