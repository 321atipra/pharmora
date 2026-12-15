import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import {
  FormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { CompositionService } from '@/core/service/composition.service';
import { MedicineService } from '@/core/service/medicine.service';
import {
  Composition,
  CompositionStatus,
  SaveCompositionRequest,
} from '@/core/interface/composition.interface';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { SelectOption } from '@/core/interface/select-option.interface';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { LayoutService } from '@/layout/service/layout.service';

/** A generic name enriched with the columns the table shows. */
interface CompositionRow extends Composition {
  usedForDisplay: string;
  medicineCount: number;
}

const NAME_MAX = 100;
const USED_FOR_MAX = 150;

/**
 * True when a medicine's stored composition ("Paracetamol 650mg + Caffeine")
 * contains this generic name as one of its ingredients.
 */
function usesComposition(genericName: string, key: string): boolean {
  return genericName
    .split('+')
    .map((part) => part.trim().toLowerCase())
    .some((part) => part === key || part.startsWith(key + ' '));
}

/** Generic Name / Composition master: list + add/edit in a popup. */
@Component({
  selector: 'app-composition-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    DialogModule,
    InputTextModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    WrapSelectComponent,
  ],
  templateUrl: './composition-list.component.html',
  styleUrl: './composition-list.component.scss',
})
export class CompositionListComponent {
  private readonly service = inject(CompositionService);
  private readonly medicineService = inject(MedicineService);
  private readonly fb = inject(FormBuilder);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [ExportAction.NEW];
  readonly nameMax = NAME_MAX;
  readonly usedForMax = USED_FOR_MAX;

  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  filters: Record<string, unknown> = { searchName: '', selectedStatus: null };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.generic.name',
      type: 'text',
      placeholder: 'app.placeholder.generic.name',
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      options: this.statusOptions,
      placeholder: 'app.placeholder.status',
    },
  ];
  private readonly applied = signal<Record<string, unknown>>({ ...this.filters });

  /** Every generic name with how many medicines use it. */
  private readonly allRows = computed<CompositionRow[]>(() => {
    const medicines = this.medicineService.getAll();
    return this.service
      .items()
      .map((c) => {
        const key = c.name.trim().toLowerCase();
        return {
          ...c,
          usedForDisplay: c.usedFor || '—',
          medicineCount: medicines.filter((m) => usesComposition(m.genericName, key)).length,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  readonly rows = computed<CompositionRow[]>(() => {
    const name = String(this.applied()['searchName'] ?? '').trim().toLowerCase();
    const status = this.applied()['selectedStatus'] as string | null;
    return this.allRows().filter(
      (r) =>
        (!name || r.name.toLowerCase().includes(name)) &&
        (!status || r.status === status),
    );
  });

  readonly TABLE_CONFIG: CommonTableConfig = {
    tableId: 'COMPOSITIONS',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.generic.name',
      usedForDisplay: 'app.label.used.for',
      medicineCount: 'app.label.medicines.mapped',
      status: 'app.label.status',
    },
    iconToHeader: { name: 'pi pi-sitemap' },
    mobileHeader: [
      { key: 'name', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      usedForDisplay: 'app.label.used.for',
      medicineCount: 'app.label.medicines.mapped',
    },
    tagColumns: ['status'],
    actions: [
      { buttonId: ActionConstant.EDIT, icon: 'pi pi-pencil', severity: 'info', type: 'BUTTON' },
      { buttonId: ActionConstant.DELETE, icon: 'pi pi-trash', severity: 'danger', type: 'BUTTON' },
    ],
  };

  // ── Add / Edit popup ─────────────────────────────────────
  readonly dialogOpen = signal(false);
  editId: number | null = null;
  /** Medicines already use this name, so it can't be renamed. */
  nameLocked = false;
  submitted = false;

  readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(NAME_MAX)]],
    usedFor: ['', Validators.maxLength(USED_FOR_MAX)],
    status: [StatusConstant.ACTIVE as string, Validators.required],
  });

  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  openDialog(row?: CompositionRow): void {
    this.editId = row?.id ?? null;
    this.nameLocked = (row?.medicineCount ?? 0) > 0;
    this.submitted = false;
    this.form.reset({
      name: row?.name ?? '',
      usedFor: row?.usedFor ?? '',
      status: row?.status ?? StatusConstant.ACTIVE,
    });
    if (this.nameLocked) {
      this.form.controls.name.disable();
    } else {
      this.form.controls.name.enable();
    }
    this.dialogOpen.set(true);
  }

  save(): void {
    this.submitted = true;
    const raw = this.form.getRawValue();
    const name = (raw.name ?? '').trim();
    if (name && this.service.isNameTaken(name, this.editId ?? undefined)) {
      this.form.controls.name.setErrors({ duplicate: true });
    }
    // a disabled control is never "invalid", so check the enabled ones
    if (!name || this.form.controls.name.errors || this.form.controls.usedFor.invalid) return;

    const payload: SaveCompositionRequest = {
      name,
      usedFor: (raw.usedFor ?? '').trim() || undefined,
      status: (raw.status ?? StatusConstant.ACTIVE) as CompositionStatus,
    };
    const editing = this.editId !== null;
    if (this.editId !== null) {
      this.service.update(this.editId, payload);
    } else {
      this.service.create(payload);
    }
    this.dialogOpen.set(false);
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.label.generic.name'),
      detail: this.translate.instant(
        editing ? 'app.label.generic.name.updated' : 'app.label.generic.name.saved',
      ),
    });
  }

  // ── List actions ─────────────────────────────────────────
  search(): void {
    this.applied.set({ ...this.filters });
  }

  reset(): void {
    this.applied.set({ ...this.filters });
  }

  onExport(action: string): void {
    if (action === ExportAction.NEW) {
      this.openDialog();
    }
  }

  handleAction(event: { action: string; row: unknown }): void {
    const row = event.row as CompositionRow;
    if (event.action === ActionConstant.EDIT) {
      this.openDialog(row);
    } else if (event.action === ActionConstant.DELETE) {
      this.confirmDelete(row);
    }
  }

  private confirmDelete(row: CompositionRow): void {
    // a generic name used by medicines can only be made inactive
    if (row.medicineCount > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.generic.name'),
        detail: this.translate.instant('app.error.generic.name.in.use'),
      });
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
      () => {
        this.service.delete(row.id);
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.generic.name'),
          detail: this.translate.instant('app.label.generic.name.deleted'),
        });
      },
    );
  }
}
