import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { SupplierService } from '@/core/service/supplier.service';
import { apiError } from '@/core/service/api.service';
import { Supplier } from '@/core/interface/supplier.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { SupplierPaymentTerm } from '@/core/constrains/supplier.constant';
import { LayoutService } from '@/layout/service/layout.service';
import { NgClass } from '@angular/common';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    NgClass,
  ],
  templateUrl: './supplier-list.component.html',
  styleUrl: './supplier-list.component.scss',
})
export class SupplierListComponent {
  private readonly service = inject(SupplierService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [
    ExportAction.LEDGER,
    ExportAction.NEW,
  ];

  readonly paymentTermOptions: SelectOption[] = [
    { label: 'Advance', value: SupplierPaymentTerm.ADVANCE },
    { label: 'COD', value: SupplierPaymentTerm.COD },
    { label: 'Net 15', value: SupplierPaymentTerm.NET_15 },
    { label: 'Net 30', value: SupplierPaymentTerm.NET_30 },
    { label: 'Net 45', value: SupplierPaymentTerm.NET_45 },
    { label: 'Net 60', value: SupplierPaymentTerm.NET_60 },
    { label: 'Net 90', value: SupplierPaymentTerm.NET_90 },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    searchGstin: '',
    selectedPaymentTerm: null,
    selectedStatus: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.supplier.name',
      type: 'text',
      placeholder: 'app.placeholder.supplier.name',
    },
    {
      key: 'searchGstin',
      label: 'app.label.gstin',
      type: 'text',
      placeholder: 'app.placeholder.gstin',
    },
    {
      key: 'selectedPaymentTerm',
      label: 'app.label.payment.term',
      type: 'select',
      placeholder: 'app.placeholder.payment.term',
      options: this.paymentTermOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  readonly SUPPLIER_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'supplier-list-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.supplier.name',
      gstin: 'app.label.gstin',
      drugLicenseNo: 'app.label.drug.license.no',
      contactPerson: 'app.label.contact.person',
      paymentTerm: 'app.label.payment.term',
      outstandingBalance: 'app.label.outstanding.balance',
      status: 'app.label.status',
    },
    tagColumns: ['paymentTerm', 'status'],
    formattedColumns: { currency: ['outstandingBalance'] },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'contactPerson', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      gstin: 'app.label.gstin',
      drugLicenseNo: 'app.label.drug.license.no',
      paymentTerm: 'app.label.payment.term',
      outstandingBalance: 'app.label.outstanding.balance',
    },
    actions: [
      {
        buttonId: 'VIEW_LEDGER',
        icon: 'pi pi-book',
        severity: 'secondary',
        tooltip: 'Ledger',
        type: 'BUTTON',
      },
      {
        buttonId: ActionConstant.EDIT,
        icon: 'pi pi-pencil',
        severity: 'info',
        tooltip: 'Edit',
        type: 'BUTTON',
      },
      {
        buttonId: ActionConstant.DELETE,
        icon: 'pi pi-trash',
        severity: 'danger',
        tooltip: 'Delete',
        type: 'BUTTON',
      },
    ],
  };

  readonly suppliers = signal<Supplier[]>(this.service.getAll());

  private refresh(): void {
    this.suppliers.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: Supplier[]): Supplier[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const gstin = ((this.filters['searchGstin'] as string) || '')
      .trim()
      .toLowerCase();
    const paymentTerm =
      (this.filters['selectedPaymentTerm'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((s) => {
      if (name && !s.name.toLowerCase().includes(name)) return false;
      if (gstin && !s.gstin.toLowerCase().includes(gstin)) return false;
      if (paymentTerm && s.paymentTerm !== paymentTerm) return false;
      if (status && s.status !== status) return false;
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

  addSupplier(): void {
    void this.router.navigate(['/supplier/create']);
  }

  editSupplier(row: Supplier): void {
    void this.router.navigate(['/supplier/edit', row.id]);
  }

  viewLedger(row: Supplier): void {
    void this.router.navigate(['/supplier/ledger', row.id]);
  }

  openLedger(): void {
    void this.router.navigate(['/supplier/ledger']);
  }

  confirmRemove(row: Supplier): void {
    if (row.inUse) {
      this.appDialogService.open(
        ConfirmDialogComponent,
        {
          styleClass: 'confirm-dialog warning',
          data: {
            header: this.translate.instant('app.label.confirmation'),
            headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
            message: this.translate.instant('app.error.supplier.in.use'),
            submitButton: this.translate.instant('app.label.deactivate'),
            submitIcon: 'pi pi-ban',
            cancelButton: this.translate.instant('app.label.cancel'),
            cancelIcon: 'fa-solid fa-times',
          },
        },
        () => this.deactivate(row),
      );
      return;
    }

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
          image: 'assets/images/delete.svg',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.remove(row),
    );
  }

  private deactivate(row: Supplier): void {
    this.service
      .deactivate(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.supplier'),
          detail: this.translate.instant('app.label.supplier.deactivated'),
        });
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private remove(row: Supplier): void {
    this.service
      .delete(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.supplier'),
          detail: this.translate.instant('app.label.supplier.deleted'),
        });
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.supplier'),
      detail: apiError(err),
    });
  }

  handleAction(event: { action: string; row: Supplier }): void {
    switch (event.action) {
      case 'VIEW_LEDGER':
        this.viewLedger(event.row);
        break;
      case ActionConstant.EDIT:
        this.editSupplier(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  trackById(_: number, row: Supplier): number {
    return row.id;
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addSupplier();
      return;
    }
    if (action === ExportAction.LEDGER) {
      this.openLedger();
    }
  }

}
