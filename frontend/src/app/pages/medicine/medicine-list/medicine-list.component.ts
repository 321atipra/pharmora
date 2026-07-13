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
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { MedicineService } from '@/core/service/medicine.service';
import { Medicine } from '@/core/interface/medicine.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { MedicineScheduleType } from '@/core/constrains/medicine.constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

@Component({
  selector: 'app-medicine-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    TranslatePipe,
    ToastModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
  ],
  templateUrl: './medicine-list.component.html',
  styleUrl: './medicine-list.component.scss',
})
export class MedicineListComponent {
  private readonly service = inject(MedicineService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  readonly buttons = [
    ExportAction.EXCEL,
    ExportAction.PDF,
    ExportAction.CSV,
    ExportAction.NEW,
  ];

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchGeneric: '',
    searchBrand: '',
    searchBarcode: '',
    selectedCategory: null,
    selectedSchedule: null,
    selectedStatus: null,
  };

  readonly MEDICINE_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'medicine-list-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      genericName: 'app.label.generic.name',
      brandName: 'app.label.brand.name',
      manufacturer: 'app.label.manufacturer',
      category: 'app.label.category',
      scheduleType: 'app.label.schedule.type',
      prescriptionRequired: 'app.label.prescription.required',
      barcode: 'app.label.barcode',
      mrp: 'app.label.mrp',
      status: 'app.label.status',
    },
    tagColumns: ['scheduleType', 'status'],
    formattedColumns: { currency: ['mrp'] },
    avatarKey: 'brandName',
    mobileHeader: [
      { key: 'brandName', position: 'left' },
      { key: 'genericName', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      manufacturer: 'app.label.manufacturer',
      category: 'app.label.category',
      scheduleType: 'app.label.schedule.type',
      prescriptionRequired: 'app.label.prescription.required',
      barcode: 'app.label.barcode',
      mrp: 'app.label.mrp',
    },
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

  readonly categoryOptions: SelectOption[] = this.buildCategoryOptions();
  readonly scheduleOptions: SelectOption[] = [
    { label: 'OTC', value: MedicineScheduleType.OTC },
    { label: 'H', value: MedicineScheduleType.H },
    { label: 'H1', value: MedicineScheduleType.H1 },
    { label: 'X', value: MedicineScheduleType.X },
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchGeneric',
      label: 'app.label.generic.name',
      type: 'text',
      placeholder: 'app.placeholder.generic.name',
    },
    {
      key: 'searchBrand',
      label: 'app.label.brand.name',
      type: 'text',
      placeholder: 'app.placeholder.brand.name',
    },
    {
      key: 'searchBarcode',
      label: 'app.label.barcode',
      type: 'text',
      placeholder: 'app.placeholder.barcode',
    },
    {
      key: 'selectedCategory',
      label: 'app.label.category',
      type: 'select',
      placeholder: 'app.placeholder.category',
      options: this.categoryOptions,
    },
    {
      key: 'selectedSchedule',
      label: 'app.label.schedule.type',
      type: 'select',
      placeholder: 'app.placeholder.schedule.type',
      options: this.scheduleOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  readonly medicines = signal<Medicine[]>(this.service.getAll());

  private buildCategoryOptions(): SelectOption[] {
    const names = Array.from(
      new Set(this.service.getAll().map((m) => m.category)),
    ).sort();
    return names.map((name) => ({ label: name, value: name }));
  }

  private refresh(): void {
    this.medicines.set(this.applyFilters(this.service.getAll()));
  }

  private applyFilters(rows: Medicine[]): Medicine[] {
    const generic = ((this.filters['searchGeneric'] as string) || '')
      .trim()
      .toLowerCase();
    const brand = ((this.filters['searchBrand'] as string) || '')
      .trim()
      .toLowerCase();
    const barcode = ((this.filters['searchBarcode'] as string) || '')
      .trim()
      .toLowerCase();
    const category =
      (this.filters['selectedCategory'] as string | null) ?? null;
    const schedule =
      (this.filters['selectedSchedule'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((m) => {
      if (generic && !m.genericName.toLowerCase().includes(generic))
        return false;
      if (brand && !m.brandName.toLowerCase().includes(brand)) return false;
      if (barcode && !m.barcode.toLowerCase().includes(barcode)) return false;
      if (category && m.category !== category) return false;
      if (schedule && m.scheduleType !== schedule) return false;
      if (status && m.status !== status) return false;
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

  addMedicine(): void {
    this.router.navigate(['/medicine/create']);
  }

  editMedicine(row: Medicine): void {
    this.router.navigate(['/medicine/edit', row.id]);
  }

  confirmRemove(row: Medicine): void {
    if (row.inUse) {
      this.appDialogService.open(
        ConfirmDialogComponent,
        {
          styleClass: 'confirm-dialog warning',
          data: {
            header: this.translate.instant('app.label.confirmation'),
            headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
            message: this.translate.instant('app.error.medicine.in.use'),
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

  private deactivate(row: Medicine): void {
    this.service.deactivate(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.medicine'),
      detail: this.translate.instant('app.label.medicine.deactivated'),
    });
  }

  private remove(row: Medicine): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.medicine'),
      detail: this.translate.instant('app.label.medicine.deleted'),
    });
  }

  handleAction(event: { action: string; row: Medicine }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.editMedicine(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  trackById(_: number, row: Medicine): number {
    return row.id;
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addMedicine();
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
