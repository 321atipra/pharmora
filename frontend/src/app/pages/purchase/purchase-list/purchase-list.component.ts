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
import { PurchaseService } from '@/core/service/purchase.service';
import { PurchaseOrder } from '@/core/interface/purchase.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { PurchaseOrderStatus } from '@/core/constrains/purchase.constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

@Component({
  selector: 'app-purchase-list',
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
  templateUrl: './purchase-list.component.html',
  styleUrl: './purchase-list.component.scss',
})
export class PurchaseListComponent {
  private readonly service = inject(PurchaseService);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly datePipe = new DatePipe('en-US');
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [
    ExportAction.EXCEL,
    ExportAction.PDF,
    ExportAction.CSV,
    ExportAction.GRN,
    ExportAction.THREE_WAY_MATCH,
    ExportAction.NEW_PO,
  ];

  readonly supplierOptions: SelectOption[] = this.buildSupplierOptions();
  readonly statusOptions: SelectOption[] = [
    { label: 'Draft', value: StatusConstant.DRAFT },
    { label: 'Pending Approval', value: StatusConstant.PENDING_APPROVAL },
    { label: 'Approved', value: StatusConstant.APPROVED },
    {
      label: 'Partially Received',
      value: PurchaseOrderStatus.PARTIALLY_RECEIVED,
    },
    { label: 'Received', value: PurchaseOrderStatus.RECEIVED },
    { label: 'Cancelled', value: PurchaseOrderStatus.CANCELLED },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchPo: '',
    selectedSupplier: null,
    selectedStatus: null,
    fromDate: null,
    toDate: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchPo',
      label: 'app.label.po.number',
      type: 'text',
      placeholder: 'app.placeholder.po.number',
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

  readonly orders = signal<PurchaseOrder[]>(this.service.getAll());

  private static readonly RECEIVE = 'RECEIVE';

  readonly PURCHASE_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'purchase-order-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      poNumber: 'app.label.po.number',
      supplierName: 'app.label.supplier',
      orderDateDisplay: 'app.label.order.date',
      expectedDateDisplay: 'app.label.expected.date',
      grandTotal: 'app.label.grand.total',
      status: 'app.label.status',
    },
    avatarKey: 'poNumber',
    mobileHeader: [
      { key: 'poNumber', position: 'left' },
      { key: 'supplierName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      orderDateDisplay: 'app.label.order.date',
      expectedDateDisplay: 'app.label.expected.date',
      grandTotal: 'app.label.grand.total',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['grandTotal'] },
  };

  readonly tableRows = computed(() =>
    this.orders().map((row) => ({
      ...row,
      orderDateDisplay:
        this.datePipe.transform(row.orderDate, 'dd-MMM-yyyy') ?? '',
      expectedDateDisplay:
        this.datePipe.transform(row.expectedDate, 'dd-MMM-yyyy') ?? '',
      actions: this.actionsFor(row),
    })),
  );

  private actionsFor(row: PurchaseOrder): TableAction[] {
    const actions: TableAction[] = [
      {
        buttonId: ActionConstant.VIEW,
        icon: 'pi pi-eye',
        severity: 'secondary',
        tooltip: 'View',
        type: 'BUTTON',
      },
    ];
    if (this.canEdit(row)) {
      actions.push({
        buttonId: ActionConstant.EDIT,
        icon: 'pi pi-pencil',
        severity: 'info',
        tooltip: 'Edit',
        type: 'BUTTON',
      });
    }
    if (this.canApprove(row)) {
      actions.push({
        buttonId: ActionConstant.APPROVE,
        icon: 'pi pi-check',
        severity: 'success',
        tooltip: 'Approve',
        type: 'BUTTON',
      });
    }
    if (this.canReceive(row)) {
      actions.push({
        buttonId: PurchaseListComponent.RECEIVE,
        icon: 'pi pi-box',
        severity: 'warn',
        tooltip: 'Receive',
        type: 'BUTTON',
      });
    }
    return actions;
  }

  handleAction(event: { action: string; row: PurchaseOrder }): void {
    switch (event.action) {
      case ActionConstant.VIEW:
        this.viewOrder(event.row);
        break;
      case ActionConstant.EDIT:
        this.editOrder(event.row);
        break;
      case ActionConstant.APPROVE:
        this.approve(event.row);
        break;
      case PurchaseListComponent.RECEIVE:
        this.goToGrn(event.row);
        break;
    }
  }

  private buildSupplierOptions(): SelectOption[] {
    const names = Array.from(
      new Set(this.service.getAll().map((o) => o.supplierName)),
    ).sort();
    return names.map((name) => ({ label: name, value: name }));
  }

  private refresh(): void {
    this.orders.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: PurchaseOrder[]): PurchaseOrder[] {
    const po = ((this.filters['searchPo'] as string) || '')
      .trim()
      .toLowerCase();
    const selectedSupplier =
      (this.filters['selectedSupplier'] as string | null) ?? null;
    const selectedStatus =
      (this.filters['selectedStatus'] as string | null) ?? null;
    const fromDate = this.filters['fromDate'] as Date | null;
    const toDate = this.filters['toDate'] as Date | null;
    const from = fromDate ? new Date(fromDate).getTime() : null;
    const to = toDate ? new Date(toDate).getTime() : null;
    return rows.filter((o) => {
      if (po && !o.poNumber.toLowerCase().includes(po)) return false;
      if (selectedSupplier && o.supplierName !== selectedSupplier) return false;
      if (selectedStatus && o.status !== selectedStatus) return false;
      const orderTime = new Date(o.orderDate).getTime();
      if (from !== null && orderTime < from) return false;
      if (to !== null && orderTime > to) return false;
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

  addOrder(): void {
    this.router.navigate(['/purchase/create']);
  }

  viewOrder(row: PurchaseOrder): void {
    this.router.navigate(['/purchase/edit', row.id]);
  }

  editOrder(row: PurchaseOrder): void {
    this.router.navigate(['/purchase/edit', row.id]);
  }

  goToGrn(row: PurchaseOrder): void {
    this.router.navigate(['/purchase/grn', row.id]);
  }

  approve(row: PurchaseOrder): void {
    this.router.navigate(['/purchase/edit', row.id]);
  }

  openGrn(): void {
    this.router.navigate(['/purchase/grn']);
  }

  openInvoice(): void {
    this.router.navigate(['/purchase/invoice']);
  }

  canApprove(row: PurchaseOrder): boolean {
    return row.status === StatusConstant.PENDING_APPROVAL;
  }

  canReceive(row: PurchaseOrder): boolean {
    return (
      row.status === StatusConstant.APPROVED ||
      row.status === PurchaseOrderStatus.PARTIALLY_RECEIVED
    );
  }

  canEdit(row: PurchaseOrder): boolean {
    return row.status === StatusConstant.DRAFT;
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW_PO) {
      this.addOrder();
      return;
    }
    if (action === ExportAction.GRN) {
      this.openGrn();
      return;
    }
    if (action === ExportAction.THREE_WAY_MATCH) {
      this.openInvoice();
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
