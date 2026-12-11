import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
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
import { MedicineService } from '@/core/service/medicine.service';
import { Category } from '@/core/interface/category.interface';
import { Medicine } from '@/core/interface/medicine.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { FilterField } from '@/core/interface/common-filter-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { CommonTabViewComponent } from '@/core/shared/common-tab-view/common-tab-view.component';
import {
  CommonTableConfig,
  TabItem,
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
  parentName: string;
  actions: TableAction[];
};

/** A medicine flattened to the columns the expansion sub-table renders. */
type MedicineRow = {
  id: number;
  medicineName: string;
  brandName: string;
  strengthDisplay: string;
  form: string;
  scheduleType: string;
  gstDisplay: string;
  status: string;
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
    CommonTabViewComponent,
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
    ExportAction.EXCEL,
    ExportAction.PDF,
    ExportAction.CSV,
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

  private readonly EMPTY_MEDICINES: MedicineRow[] = [];

  /** Flat list of every category + sub-category; each row expands to its medicines. */
  readonly categoryRows = signal<CategoryRow[]>(this.buildRows());
  /** Medicines grouped by category/sub-category name — read by the expansion panel. */
  private readonly medicineMap = signal<Map<string, MedicineRow[]>>(
    this.buildMedicineMap(),
  );

  /** Active tab: 0 = Categories, 1 = Sub-Categories (`?tab=sub` opens the second). */
  readonly activeTab = signal(
    inject(ActivatedRoute).snapshot.queryParamMap.get('tab') === 'sub' ? 1 : 0,
  );

  /** Top-level categories (tab 0) — each expands to its sub-categories. */
  readonly parentRows = computed(() =>
    this.categoryRows().filter((c) => c.parentId === null),
  );
  /** Sub-categories (tab 1) — each expands to its medicines. */
  readonly subRows = computed(() =>
    this.categoryRows().filter((c) => c.parentId !== null),
  );

  readonly tabData = computed<Record<string, unknown>[]>(
    () =>
      (this.activeTab() === 1
        ? this.subRows()
        : this.parentRows()) as unknown as Record<string, unknown>[],
  );
  readonly tabTableConfig = computed<CommonTableConfig>(() =>
    this.activeTab() === 1 ? this.SUB_TABLE_CONFIG : this.CATEGORY_TABLE_CONFIG,
  );

  readonly tabList = computed<TabItem[]>(() => [
    {
      value: 0,
      theme: 'teal',
      title: this.translate.instant('app.label.categories'),
      icon: 'pi pi-folder',
      background: 'primary',
      color: 'text-primary',
      notify: true,
      notificationCount: this.parentRows().length,
    },
    {
      value: 1,
      theme: 'blue',
      title: this.translate.instant('app.label.sub.categories'),
      icon: 'pi pi-sitemap',
      background: 'info',
      color: 'text-teal-600',
      notify: true,
      notificationCount: this.subRows().length,
    },
  ]);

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

  /** Sub-categories grid — each row expands to its medicines. */
  readonly SUB_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'SUB_CATEGORIES',
    dataKey: 'id',
    hasAccordian: true,
    desktopColumns: {
      name: 'app.label.sub.category.name',
      parentName: 'app.label.parent.category',
      defaultGstDisplay: 'app.label.gst',
      medicineCount: 'app.label.medicine.count',
      status: 'app.label.status',
    },
    iconToHeader: { name: 'pi pi-folder-open' },
    initialSortField: ['status'],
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
    const all = this.service.getAll();
    const names = new Map(all.map((c) => [c.id, c.name]));
    const map = new Map<number, CategoryRow[]>();
    for (const c of all) {
      if (c.parentId === null) continue;
      const bucket = map.get(c.parentId) ?? [];
      bucket.push(this.toRowData(c, names));
      map.set(c.parentId, bucket);
    }
    return map;
  });

  childrenFor(row: { id: number }): CategoryRow[] {
    return this.childMap().get(row.id) ?? this.EMPTY_CHILDREN;
  }

  /** Child (medicine) sub-table shown inside a category's expansion panel. */
  readonly MEDICINE_SUB_CONFIG: CommonTableConfig = {
    tableId: 'CATEGORY_MEDICINES',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      medicineName: 'app.label.medicine.name',
      brandName: 'app.label.brand',
      strengthDisplay: 'app.label.strength',
      form: 'app.label.form',
      scheduleType: 'app.label.default.schedule',
      gstDisplay: 'app.label.gst',
      status: 'app.label.status',
    },
    iconToHeader: { medicineName: 'pi pi-link' }, // link badge before the medicine name
    initialSortField: ['status'],
  };

  /** Medicines for a given category/sub-category row (stable reference for OnPush). */
  medicinesFor(row: { name: string }): MedicineRow[] {
    return this.medicineMap().get(row.name) ?? this.EMPTY_MEDICINES;
  }

  private buildRows(): CategoryRow[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const status = (this.filters['selectedStatus'] as string | null) ?? null;
    const all = this.service.getAll();
    const byName = new Map(all.map((c) => [c.id, c.name]));
    // each top-level category followed by its sub-categories
    const ordered = all
      .filter((c) => c.parentId === null)
      .flatMap((p) => [p, ...all.filter((c) => c.parentId === p.id)]);
    const orphans = all.filter((c) => !ordered.includes(c));
    return [...ordered, ...orphans]
      .filter((c) => this.matches(c, name, status))
      .map((c) => this.toRowData(c, byName));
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

  private buildMedicineMap(): Map<string, MedicineRow[]> {
    const map = new Map<string, MedicineRow[]>();
    for (const m of this.medicineService.getAll()) {
      const row = this.toMedicineRow(m);
      for (const key of [m.category, m.subCategory].filter(Boolean)) {
        const bucket = map.get(key) ?? [];
        bucket.push(row);
        map.set(key, bucket);
      }
    }
    return map;
  }

  /** Enrich a category with the precomputed display strings + applicable row actions. */
  private toRowData(c: Category, names: Map<number, string>): CategoryRow {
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
      parentName: c.parentId === null ? '—' : (names.get(c.parentId) ?? '—'),
      defaultGstDisplay: this.gstLabel(c.defaultGstSlab),
      actions,
    };
  }

  /** Flatten a medicine to the sub-table columns + per-row edit/delete actions. */
  private toMedicineRow(m: Medicine): MedicineRow {
    const { name, strength } = this.splitStrength(m.genericName);
    return {
      id: m.id,
      medicineName: name,
      brandName: m.brandName,
      strengthDisplay: strength,
      form: m.unitOfMeasure,
      scheduleType: m.scheduleType,
      gstDisplay: `${m.gstSlab}%`,
      status: m.status,
      actions: [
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
      ],
    };
  }

  /** Split "Paracetamol 650mg" → { name: "Paracetamol", strength: "650mg" }. */
  private splitStrength(generic: string): { name: string; strength: string } {
    const match = generic.match(
      /\s*(\d[\d.]*\s*(?:mg|mcg|ml|g|iu)[^\s]*)\s*$/i,
    );
    if (!match || match.index === undefined) {
      return { name: generic, strength: '' };
    }
    return {
      name: generic.slice(0, match.index).trim(),
      strength: match[1].trim(),
    };
  }

  handleAction(event: {
    action: string;
    tab?: number | Partial<TabItem>;
    row: unknown;
  }): void {
    if (event.action === ActionConstant.TAB_CHANGE) {
      this.activeTab.set(typeof event.tab === 'number' ? event.tab : 0);
      return;
    }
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

  viewAllMedicines(row: { name: string }): void {
    this.router.navigate(['/medicine'], {
      queryParams: { category: row.name },
    });
  }

  handleMedicineAction(event: { action: string; row: MedicineRow }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.router.navigate(['/medicine/edit', event.row.id]);
        break;
      case ActionConstant.DELETE:
        this.confirmRemoveMedicine(event.row);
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
    this.medicineMap.set(this.buildMedicineMap());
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
    this.router.navigate(['/category/create']);
  }

  /** Sub-categories are added on their category's form (a new empty row). */
  addSubCategory(row: Category): void {
    this.router.navigate(['/category/edit', row.id], {
      queryParams: { addSub: 1 },
    });
  }

  editCategory(row: Category): void {
    this.router.navigate(['/category/edit', row.id]);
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

  private confirmRemoveMedicine(row: MedicineRow): void {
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
      () => this.removeMedicine(row),
    );
  }

  private deactivate(row: Category): void {
    this.service.deactivate(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.category'),
      detail: this.translate.instant('app.label.category.deactivated'),
    });
  }

  private remove(row: Category): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.category'),
      detail: this.translate.instant('app.label.category.deleted'),
    });
  }

  private removeMedicine(row: MedicineRow): void {
    this.medicineService.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.medicine'),
      detail: this.translate.instant('app.label.medicine.deleted'),
    });
  }

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.addCategory();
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
