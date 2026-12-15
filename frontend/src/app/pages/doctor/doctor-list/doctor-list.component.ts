import {
  ChangeDetectionStrategy,
  Component,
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
import { FilterField } from '@/core/interface/common-filter-config';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { apiError } from '@/core/service/api.service';
import { DoctorService } from '@/core/service/doctor.service';
import { Doctor } from '@/core/interface/doctor.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

@Component({
  selector: 'app-doctor-list',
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
  templateUrl: './doctor-list.component.html',
  styleUrl: './doctor-list.component.scss',
})
export class DoctorListComponent {
  private readonly service = inject(DoctorService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [
    ExportAction.NEW,
  ];

  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    searchPhone: '',
    selectedStatus: null,
  };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.doctor.name',
      type: 'text',
      placeholder: 'app.placeholder.doctor.name',
    },
    {
      key: 'searchPhone',
      label: 'app.label.phone',
      type: 'text',
      placeholder: 'app.placeholder.phone',
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  readonly DOCTOR_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'doctor-list',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.doctor.name',
      registrationNo: 'app.label.registration.no',
      specialization: 'app.label.specialization',
      clinic: 'app.label.clinic.hospital',
      phone: 'app.label.phone',
      status: 'app.label.status',
    },
    avatarKey: 'name',
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'phone', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      registrationNo: 'app.label.registration.no',
      specialization: 'app.label.specialization',
      clinic: 'app.label.clinic.hospital',
    },
    tagColumns: ['status'],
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

  readonly doctors = signal<Doctor[]>(this.service.getAll());

  private refresh(): void {
    this.doctors.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: Doctor[]): Doctor[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const phone = ((this.filters['searchPhone'] as string) || '').trim();
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((d) => {
      if (name && !d.name.toLowerCase().includes(name)) return false;
      if (phone && !d.phone.includes(phone)) return false;
      if (status && d.status !== status) return false;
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

  addDoctor(): void {
    void this.router.navigate(['/doctor/create']);
  }

  editDoctor(row: Doctor): void {
    void this.router.navigate(['/doctor/edit', row.id]);
  }

  confirmRemove(row: Doctor): void {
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

  private remove(row: Doctor): void {
    this.service
      .delete(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.title.doctor'),
          detail: this.translate.instant('app.label.doctor.deleted'),
        });
      })
      .catch((err: unknown) =>
        this.messageService.add({
          severity: 'error',
          summary: this.translate.instant('app.title.doctor'),
          detail: apiError(err),
        }),
      );
  }

  handleAction(event: { action: string; row: Doctor }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.editDoctor(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addDoctor();
    }
  }
}
