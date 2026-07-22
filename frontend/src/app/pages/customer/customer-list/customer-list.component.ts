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
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { FilterField } from '@/core/interface/common-filter-config';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { CustomerService } from '@/core/service/customer.service';
import { Customer } from '@/core/interface/customer.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { CustomerTypeEnum } from '@/core/constrains/customer.constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';
import { NgClass } from '@angular/common';

@Component({
  selector: 'app-customer-list',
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
  templateUrl: './customer-list.component.html',
  styleUrl: './customer-list.component.scss',
})
export class CustomerListComponent {
  private readonly service = inject(CustomerService);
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

  readonly typeOptions: SelectOption[] = [
    { label: 'Walk-in', value: CustomerTypeEnum.WALK_IN },
    { label: 'Registered', value: CustomerTypeEnum.REGISTERED },
    { label: 'Credit', value: CustomerTypeEnum.CREDIT },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    searchPhone: '',
    selectedType: null,
    selectedStatus: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.customer.name',
      type: 'text',
      placeholder: 'app.placeholder.customer.name',
    },
    {
      key: 'searchPhone',
      label: 'app.label.phone',
      type: 'text',
      placeholder: 'app.placeholder.phone',
    },
    {
      key: 'selectedType',
      label: 'app.label.customer.type',
      type: 'select',
      placeholder: 'app.placeholder.customer.type',
      options: this.typeOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  readonly CUSTOMER_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'customer-list',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.customer.name',
      phone: 'app.label.phone',
      customerType: 'app.label.type',
      creditLimit: 'app.label.credit.limit',
      outstandingBalance: 'app.label.outstanding.balance',
      loyaltyPoints: 'app.label.loyalty.points',
      status: 'app.label.status',
    },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'phone', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      customerType: 'app.label.type',
      creditLimit: 'app.label.credit.limit',
      outstandingBalance: 'app.label.outstanding.balance',
      loyaltyPoints: 'app.label.loyalty.points',
    },
    tagColumns: ['customerType', 'status'],
    formattedColumns: { currency: ['creditLimit', 'outstandingBalance'] },
    actions: [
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

  readonly customers = signal<Customer[]>(this.service.getAll());

  private refresh(): void {
    this.customers.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: Customer[]): Customer[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const phone = ((this.filters['searchPhone'] as string) || '')
      .trim()
      .toLowerCase();
    const type = (this.filters['selectedType'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((c) => {
      if (name && !c.name.toLowerCase().includes(name)) return false;
      if (phone && !c.phone.toLowerCase().includes(phone)) return false;
      if (type && c.customerType !== type) return false;
      if (status && c.status !== status) return false;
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

  addCustomer(): void {
    this.router.navigate(['/customer/create']);
  }

  editCustomer(row: Customer): void {
    this.router.navigate(['/customer/edit', row.id]);
  }

  confirmRemove(row: Customer): void {
    if (row.inUse) {
      this.appDialogService.open(
        ConfirmDialogComponent,
        {
          styleClass: 'confirm-dialog warning',
          data: {
            header: this.translate.instant('app.label.confirmation'),
            headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
            message: this.translate.instant('app.error.customer.in.use'),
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
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.remove(row),
    );
  }

  private deactivate(row: Customer): void {
    this.service.deactivate(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.customer'),
      detail: this.translate.instant('app.label.customer.deactivated'),
    });
  }

  private remove(row: Customer): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.customer'),
      detail: this.translate.instant('app.label.customer.deleted'),
    });
  }

  handleAction(event: { action: string; row: Customer }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.editCustomer(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  trackById(_: number, row: Customer): number {
    return row.id;
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addCustomer();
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
