import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CategoryService } from '@/core/service/category.service';
import { apiError } from '@/core/service/api.service';
import { MedicineService } from '@/core/service/medicine.service';
import { Category } from '@/core/interface/category.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { FilterField } from '@/core/interface/common-filter-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import {
  CommonTableConfig,
  TableAction,
} from '@/core/interface/common-table-config';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { ActionConstant } from '@/core/constrains/action-constant';
import { NgClass } from '@angular/common';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

/** A category enriched with the display fields + row actions the table renders. */
type CategoryRow = Category & {
  defaultGstDisplay: string;
  /** Number of sub-categories under a top-level category. */
  subCount: number;
  /** Parent category name ('—' for a top-level category). */
  actions: TableAction[];
};

@Component({
  selector: 'app-category-manager',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    CommonStatsComponent,
    NgClass,
  ],
  templateUrl: './category-manager.component.html',
  styleUrl: './category-manager.component.scss',
})
export class CategoryManagerComponent {
  private readonly service = inject(CategoryService);
  private readonly medicineService = inject(MedicineService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  readonly buttons = [
    ExportAction.NEW,
  ];
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = { searchName: '', selectedStatus: null };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.category.name',
      type: 'text',
      placeholder: 'app.placeholder.category.name',
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  /** Top-level categories — the one list on this screen; each row expands to its sub-categories. */
  readonly categoryRows = signal<CategoryRow[]>(this.buildRows());

  /** Categories grid — each row expands to the sub-categories under it. */
  readonly CATEGORY_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'CATEGORIES',
    dataKey: 'id',
    hasAccordian: true,
    desktopColumns: {
      name: 'app.label.category.name',
      subCount: 'app.label.sub.categories',
      medicineCount: 'app.label.medicine.count',
      status: 'app.label.status',
    },
    iconToHeader: { name: 'pi pi-folder' }, // folder glyph before the category name
    initialSortField: ['status'], // renders status as a coloured dot pill
  };

  /** Sub-categories listed inside an expanded category (no paging, no expansion). */
  readonly CHILD_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'CATEGORY_CHILDREN',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.sub.category.name',
      defaultGstDisplay: 'app.label.gst',
      medicineCount: 'app.label.medicine.count',
      status: 'app.label.status',
    },
    iconToHeader: { name: 'pi pi-folder-open' },
    initialSortField: ['status'],
  };

  private readonly EMPTY_CHILDREN: CategoryRow[] = [];

  /** Sub-categories of a category (all of them, not only the filtered ones). */
  private readonly childMap = computed(() => {
    this.categoryRows(); // refresh with the list
    const map = new Map<number, CategoryRow[]>();
    for (const c of this.service.getAll()) {
      if (c.parentId === null) continue;
      const bucket = map.get(c.parentId) ?? [];
      bucket.push(this.toRowData(c));
      map.set(c.parentId, bucket);
    }
    return map;
  });

  childrenFor(row: { id: number }): CategoryRow[] {
    return this.childMap().get(row.id) ?? this.EMPTY_CHILDREN;
  }

  private buildRows(): CategoryRow[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    const all = this.service.getAll();
    // a category shows when it matches, or when one of its sub-categories does
    return all
      .filter((c) => c.parentId === null)
      .filter(
        (p) =>
          this.matches(p, name, status) ||
          all.some((c) => c.parentId === p.id && this.matches(c, name, status)),
      )
      .map((c) => this.toRowData(c));
  }


  /** KPI cards — always over the full list, not the filtered view. */
  readonly stats = computed<StatCard[]>(() => {
    this.categoryRows(); // re-run after add/delete/refresh
    const all = this.service.getAll();
    return [
      {
        label: 'app.label.categories',
        value: all.filter((c) => c.parentId === null).length,
        icon: 'pi pi-folder',
        variant: 'primary',
      },
      {
        label: 'app.label.sub.categories',
        value: all.filter((c) => c.parentId !== null).length,
        icon: 'pi pi-sitemap',
        variant: 'info',
      },
      {
        label: 'app.label.medicines.mapped',
        value: this.medicineService.getAll().filter((m) => !!m.category).length,
        icon: 'pi pi-box',
        variant: 'accent',
      },
      {
        label: 'app.label.inactive',
        value: all.filter((c) => c.status === 'Inactive').length,
        icon: 'pi pi-ban',
        variant: 'warning',
      },
    ];
  });

  private toRowData(c: Category): CategoryRow {
    const actions: TableAction[] = [];
    if (c.parentId === null) {
      actions.push({
        buttonId: 'ADD_SUB',
        icon: 'pi pi-plus',
        severity: 'success',
        tooltip: 'app.label.new.sub.category',
        type: 'BUTTON',
      });
    }
    actions.push(
      {
        buttonId: ActionConstant.EDIT,
        icon: 'pi pi-pencil',
        severity: 'info',
        type: 'BUTTON',
      },
      {
        buttonId: ActionConstant.DELETE,
        icon: 'pi pi-trash',
        severity: 'danger',
        type: 'BUTTON',
      },
    );
    return {
      ...c,
      subCount: c.parentId === null ? this.service.getAll().filter((x) => x.parentId === c.id).length : 0,
      defaultGstDisplay: this.gstLabel(c.defaultGstSlab),
      actions,
    };
  }

  handleAction(event: { action: string; row: unknown }): void {
    const row = event.row as unknown as CategoryRow | null;
    if (!row) return;
    switch (event.action) {
      case 'ADD_SUB':
        this.addSubCategory(row);
        break;
      case ActionConstant.EDIT:
        this.editCategory(row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(row);
        break;
    }
  }

  private matches(row: Category, name: string, status: string | null): boolean {
    if (name && !row.name.toLowerCase().includes(name)) return false;
    if (status && row.status !== status) return false;
    return true;
  }

  private refresh(): void {
    this.categoryRows.set(this.buildRows());
  }

  search(): void {
    this.refresh();
  }

  reset(): void {
    // the shared filter bar clears `filters` via two-way binding before this fires
    this.refresh();
  }

  gstLabel(slab: number | null): string {
    return slab === null
      ? this.translate.instant('app.label.not.set')
      : `${slab}%`;
  }


  addCategory(): void {
    void this.router.navigate(['/category/create']);
  }

  /** Sub-categories are added on their category's form (a new empty row). */
  addSubCategory(row: Category): void {
    void this.router.navigate(['/category/edit', row.id], {
      queryParams: { addSub: 1 },
    });
  }

  editCategory(row: Category): void {
    void this.router.navigate(['/category/edit', row.id]);
  }

  confirmRemove(row: Category): void {
    // Exception 2 — a Category with child Sub-Categories cannot be deleted.
    if (row.parentId === null && this.service.hasChildren(row.id)) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.category'),
        detail: this.translate.instant('app.error.category.has.children'),
      });
      return;
    }

    // BR-CAT-03 — nodes with assigned medicines can only be deactivated.
    if (row.medicineCount > 0) {
      this.appDialogService.open(
        ConfirmDialogComponent,
        {
          styleClass: 'confirm-dialog warning',
          data: {
            header: this.translate.instant('app.label.confirmation'),
            headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
            message: this.translate.instant('app.error.category.in.use'),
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

  private deactivate(row: Category): void {
    this.service
      .deactivate(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.category'),
          detail: this.translate.instant('app.label.category.deactivated'),
        });
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private remove(row: Category): void {
    this.service
      .delete(row.id)
      .then(() => {
        this.refresh();
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.category'),
          detail: this.translate.instant('app.label.category.deleted'),
        });
      })
      .catch((err: unknown) => this.toastError(err));
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.category'),
      detail: apiError(err),
    });
  }

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addCategory();
    }
  }

}
