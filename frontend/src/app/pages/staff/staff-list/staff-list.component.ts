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
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { StaffService } from '@/core/service/staff.service';
import { Staff } from '@/core/interface/staff.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StaffRole } from '@/core/constrains/staff.constant';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

/** Staff row plus a preformatted joining-date string for display. */
type StaffRow = Staff & { joiningDateDisplay: string };

@Component({
  selector: 'app-staff-list',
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
  templateUrl: './staff-list.component.html',
  styleUrl: './staff-list.component.scss',
})
export class StaffListComponent {
  private readonly service = inject(StaffService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);
  private readonly datePipe = new DatePipe('en-US');

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [
    ExportAction.EXCEL,
    ExportAction.PDF,
    ExportAction.CSV,
    ExportAction.NEW,
  ];

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    searchEmployeeId: '',
    selectedRole: null,
    selectedStatus: null,
  };

  readonly STAFF_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'STAFF_LIST',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.name',
      employeeId: 'app.label.employee.id',
      role: 'app.label.role',
      phone: 'app.label.phone',
      joiningDateDisplay: 'app.label.date.of.joining',
      salary: 'app.label.salary',
      status: 'app.label.status',
    },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'employeeId', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      role: 'app.label.role',
      phone: 'app.label.phone',
      joiningDateDisplay: 'app.label.date.of.joining',
      salary: 'app.label.salary',
    },
    tagColumns: ['role', 'status'],
    formattedColumns: { currency: ['salary'] },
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

  readonly roleOptions: SelectOption[] = [
    {
      label: this.translate.instant('app.label.administrator'),
      value: StaffRole.ADMIN,
    },
    {
      label: this.translate.instant('app.label.manager'),
      value: StaffRole.MANAGER,
    },
    {
      label: this.translate.instant('app.label.pharmacist'),
      value: StaffRole.PHARMACIST,
    },
    {
      label: this.translate.instant('app.label.cashier'),
      value: StaffRole.CASHIER,
    },
    {
      label: this.translate.instant('app.label.store.keeper'),
      value: StaffRole.STORE_KEEPER,
    },
  ];
  readonly statusOptions: SelectOption[] = [
    {
      label: this.translate.instant('app.label.active'),
      value: StatusConstant.ACTIVE,
    },
    {
      label: this.translate.instant('app.label.inactive'),
      value: StatusConstant.INACTIVE,
    },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.name',
      type: 'text',
      placeholder: 'app.placeholder.name',
    },
    {
      key: 'searchEmployeeId',
      label: 'app.label.employee.id',
      type: 'text',
      placeholder: 'app.placeholder.employee.id',
    },
    {
      key: 'selectedRole',
      label: 'app.label.role',
      type: 'select',
      placeholder: 'app.placeholder.role',
      options: this.roleOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  readonly staff = signal<StaffRow[]>(this.toRows(this.service.getAll()));

  /** Attach a preformatted joining-date string (config mode has no date formatter). */
  private toRows(list: Staff[]): StaffRow[] {
    return list.map((s) => ({
      ...s,
      joiningDateDisplay:
        this.datePipe.transform(s.joiningDate, 'dd-MMM-yyyy') ?? '',
    }));
  }

  private refresh(): void {
    this.staff.set(this.toRows(this.applyFilters(this.service.getAll())));
  }

  private applyFilters(rows: Staff[]): Staff[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const employeeId = ((this.filters['searchEmployeeId'] as string) || '')
      .trim()
      .toLowerCase();
    const role = (this.filters['selectedRole'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((s) => {
      if (name && !s.name.toLowerCase().includes(name)) return false;
      if (employeeId && !s.employeeId.toLowerCase().includes(employeeId))
        return false;
      if (role && s.role !== role) return false;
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

  addStaff(): void {
    this.router.navigate(['/staff/create']);
  }

  editStaff(row: Staff): void {
    this.router.navigate(['/staff/edit', row.id]);
  }

  confirmRemove(row: Staff): void {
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

  private remove(row: Staff): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.staff'),
      detail: this.translate.instant('app.label.staff.deleted'),
    });
  }

  handleAction(event: { action: string; row: Staff }): void {
    if (event.action === ActionConstant.EDIT) {
      this.editStaff(event.row);
    } else if (event.action === ActionConstant.DELETE) {
      this.confirmRemove(event.row);
    }
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addStaff();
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
