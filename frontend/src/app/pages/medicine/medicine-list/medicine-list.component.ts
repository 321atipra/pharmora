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
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { MedicineService } from '@/core/service/medicine.service';
import { apiError } from '@/core/service/api.service';
import { Medicine } from '@/core/interface/medicine.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { LookupService } from '@/core/service/lookup.service';
import { PackUnitService } from '@/core/service/pack-unit.service';
import { PackUnit, packUnitLabel } from '@/core/interface/pack-unit.interface';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';
import { StatCard } from '@/core/interface/common-stat-config';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';

/** A medicine plus the text shown in the list's display columns. */
interface MedicineRow extends Medicine {
  code: string;
  genericDisplay: string;
  packsDisplay: string;
}

@Component({
  selector: 'app-medicine-list',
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
  templateUrl: './medicine-list.component.html',
  styleUrl: './medicine-list.component.scss',
})
export class MedicineListComponent {
  private readonly service = inject(MedicineService);
  private readonly packUnitService = inject(PackUnitService);
  private readonly lookupService = inject(LookupService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  readonly buttons = [
    ExportAction.NEW,
  ];

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    selectedType: null,
    selectedCategory: null,
    selectedStatus: null,
  };

  readonly MEDICINE_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'medicine-list-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      code: 'app.label.medicine.code',
      brandName: 'app.label.medicine.brand.name',
      genericDisplay: 'app.label.generic.composition',
      unitOfMeasure: 'app.label.medicine.type',
      packsDisplay: 'app.label.pack.sizes',
      manufacturer: 'app.label.manufacturer',
      subCategory: 'app.label.sub.category',
      prescriptionRequired: 'app.label.prescription.required',
      status: 'app.label.status',
    },
    tagColumns: ['status'],
    avatarKey: 'brandName',
    mobileHeader: [
      { key: 'brandName', position: 'left' },
      { key: 'genericDisplay', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      code: 'app.label.medicine.code',
      unitOfMeasure: 'app.label.medicine.type',
      packsDisplay: 'app.label.pack.sizes',
      manufacturer: 'app.label.manufacturer',
      subCategory: 'app.label.sub.category',
      prescriptionRequired: 'app.label.prescription.required',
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
  readonly typeOptions: SelectOption[] = this.lookupService.filterOptions('MEDICINE_TYPE');
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.medicine.name',
      type: 'text',
      placeholder: 'app.placeholder.medicine.name',
    },
    {
      key: 'selectedType',
      label: 'app.label.medicine.type',
      type: 'select',
      placeholder: 'app.placeholder.medicine.type',
      options: this.typeOptions,
    },
    {
      key: 'selectedCategory',
      label: 'app.label.category',
      type: 'select',
      placeholder: 'app.placeholder.category',
      options: this.categoryOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  /** Filtered rows shown in the table. */
  readonly medicines = signal<MedicineRow[]>(this.toRows(this.service.getAll()));

  /** Full catalog — drives the summary cards (stable, not affected by filters). */
  private readonly allRows = signal<MedicineRow[]>(this.toRows(this.service.getAll()));

  /** Table loading flag — surfaces the shared table's loading overlay. */
  readonly loading = signal(false);

  /** Summary KPI cards for the shared `app-common-stats` bar. */
  readonly stats = computed<StatCard[]>(() => {
    const rows = this.allRows();
    return [
      {
        label: 'app.label.total.medicines',
        value: rows.length,
        icon: 'pi pi-box',
        variant: 'primary',
      },
      {
        label: 'app.label.prescription.required',
        value: rows.filter((m) => m.prescriptionRequired === 'Yes').length,
        icon: 'pi pi-file-edit',
        variant: 'accent',
      },
      {
        label: 'app.label.active',
        value: rows.filter((m) => m.status === StatusConstant.ACTIVE).length,
        icon: 'pi pi-check-circle',
        variant: 'success',
      },
      {
        label: 'app.label.inactive',
        value: rows.filter((m) => m.status !== StatusConstant.ACTIVE).length,
        icon: 'pi pi-ban',
        variant: 'danger',
      },
    ];
  });

  /** Adds the display columns (code, generic + strength, pack sizes). */
  private toRows(items: Medicine[]): MedicineRow[] {
    return items.map((m) => ({
      ...m,
      code: this.service.codeOf(m),
      genericDisplay: [m.genericName, m.strength].filter(Boolean).join(' ') || '—',
      packsDisplay:
        (m.packs ?? [])
          .map((p) => this.packUnitService.getById(p.packUnitId))
          .filter((u): u is PackUnit => !!u)
          .map((u) => packUnitLabel(u))
          .join(', ') || '—',
    }));
  }

  private buildCategoryOptions(): SelectOption[] {
    const names = Array.from(
      new Set(this.service.getAll().map((m) => m.category)),
    ).sort((a, b) => a.localeCompare(b));
    return names.map((name) => ({ label: name, value: name }));
  }

  private refresh(): void {
    // Brief loading pass so the shared table's loading state surfaces (and the
    // screen behaves like it will once wired to a real backend).
    this.loading.set(true);
    const all = this.toRows(this.service.getAll());
    this.allRows.set(all);
    setTimeout(() => {
      this.medicines.set(this.applyFilters(all));
      this.loading.set(false);
    }, 300);
  }

  private applyFilters(rows: MedicineRow[]): MedicineRow[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const type = (this.filters['selectedType'] as string | null) ?? null;
    const category =
      (this.filters['selectedCategory'] as string | null) ?? null;
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    return rows.filter((m) => {
      if (
        name &&
        ![m.brandName, m.genericName, m.code].some((v) => v.toLowerCase().includes(name))
      )
        return false;
      if (type && m.unitOfMeasure !== type) return false;
      if (category && m.category !== category) return false;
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
    void this.router.navigate(['/medicine/create']);
  }

  editMedicine(row: Medicine): void {
    void this.router.navigate(['/medicine/edit', row.id]);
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
          image: 'assets/images/delete.svg',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.remove(row),
    );
  }

  private deactivate(row: Medicine): void {
    this.service
      .deactivate(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.medicine'),
          detail: this.translate.instant('app.label.medicine.deactivated'),
        });
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private remove(row: Medicine): void {
    this.service
      .delete(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.medicine'),
          detail: this.translate.instant('app.label.medicine.deleted'),
        });
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.medicine'),
      detail: apiError(err),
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
    }
  }

}
