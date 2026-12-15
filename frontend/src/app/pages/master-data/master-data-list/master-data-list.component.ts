import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { LookupService } from '@/core/service/lookup.service';
import { apiError } from '@/core/service/api.service';
import {
  LookupStatus,
  LookupType,
  LookupView,
} from '@/core/interface/lookup.interface';
import { CommonTableConfig, TableAction } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { SelectOption } from '@/core/interface/select-option.interface';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';
import { LayoutService } from '@/layout/service/layout.service';

/** A lookup value enriched with the columns the table shows. */
interface LookupRow extends LookupView {
  typeLabel: string;
  builtIn: string;
  actions: TableAction[];
}

/** Fallback when the server sends no max length for a type. */
const VALUE_MAX = 100;

const EDIT_ACTION: TableAction = {
  buttonId: ActionConstant.EDIT,
  icon: 'pi pi-pencil',
  severity: 'info',
  type: 'BUTTON',
};
const DELETE_ACTION: TableAction = {
  buttonId: ActionConstant.DELETE,
  icon: 'pi pi-trash',
  severity: 'danger',
  type: 'BUTTON',
};

/**
 * Master Data: the lookup values behind the app's dropdowns (medicine types,
 * pack types, GST slabs, payment terms, …) — list + add/edit in a popup.
 */
@Component({
  selector: 'app-master-data-list',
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
    InputNumberModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    WrapSelectComponent,
  ],
  templateUrl: './master-data-list.component.html',
  styleUrl: './master-data-list.component.scss',
})
export class MasterDataListComponent implements OnInit {
  private readonly service = inject(LookupService);
  private readonly fb = inject(FormBuilder);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [ExportAction.NEW];

  readonly typeOptions: SelectOption<string | number>[] = this.service
    .types()
    .map((t) => ({ label: t.label, value: t.type }));
  readonly statusOptions: SelectOption[] = [
    { label: 'Active', value: StatusConstant.ACTIVE },
    { label: 'Inactive', value: StatusConstant.INACTIVE },
  ];

  filters: Record<string, unknown> = { selectedType: null, searchValue: '', selectedStatus: null };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'selectedType',
      label: 'app.label.type',
      type: 'select',
      options: this.typeOptions,
      placeholder: 'app.placeholder.type',
    },
    {
      key: 'searchValue',
      label: 'app.label.value',
      type: 'text',
      placeholder: 'app.placeholder.value',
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

  /** Every lookup value, in the server's order (type, order, value). */
  private readonly allRows = computed<LookupRow[]>(() => {
    const labels = new Map(this.service.types().map((t) => [t.type, t.label]));
    const yes = this.translate.instant('app.label.yes');
    const no = this.translate.instant('app.label.no');
    return this.service.items().map((i) => ({
      ...i,
      typeLabel: labels.get(i.type) ?? i.type,
      builtIn: i.isSystem ? yes : no,
      // built-in values can never be deleted, so their delete button is hidden
      actions: i.isSystem ? [EDIT_ACTION] : [EDIT_ACTION, DELETE_ACTION],
    }));
  });

  readonly rows = computed<LookupRow[]>(() => {
    const type = this.applied()['selectedType'] as LookupType | null;
    const value = String(this.applied()['searchValue'] ?? '').trim().toLowerCase();
    const status = this.applied()['selectedStatus'] as string | null;
    return this.allRows().filter(
      (r) =>
        (!type || r.type === type) &&
        (!value || r.value.toLowerCase().includes(value)) &&
        (!status || r.status === status),
    );
  });

  readonly TABLE_CONFIG: CommonTableConfig = {
    tableId: 'MASTER_DATA',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      typeLabel: 'app.label.type',
      value: 'app.label.value',
      sortOrder: 'app.label.sort.order',
      status: 'app.label.status',
      builtIn: 'app.label.built.in',
      inUse: 'app.label.used.by',
    },
    iconToHeader: { typeLabel: 'pi pi-list' },
    mobileHeader: [
      { key: 'value', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      typeLabel: 'app.label.type',
      sortOrder: 'app.label.sort.order',
      builtIn: 'app.label.built.in',
      inUse: 'app.label.used.by',
    },
    tagColumns: ['status'],
  };

  // ── Add / Edit popup ─────────────────────────────────────
  readonly dialogOpen = signal(false);
  editId: number | null = null;
  /** Built-in value: only its order can change. */
  systemLocked = false;
  /** Records use this value: it can't be renamed (it can be made inactive). */
  inUseLocked = false;
  submitted = false;
  readonly saving = signal(false);
  valueMax = VALUE_MAX;

  readonly form = this.fb.group({
    type: [null as LookupType | null, Validators.required],
    value: ['', [Validators.required, (c: AbstractControl) => this.valueRules(c)]],
    sortOrder: [null as number | null, Validators.min(0)],
    status: [StatusConstant.ACTIVE as string, Validators.required],
  });

  /** The picked type needs a number (GST slab). */
  get isNumeric(): boolean {
    const type = this.form?.controls.type.value;
    return !!type && !!this.service.typeInfo(type)?.numeric;
  }

  ngOnInit(): void {
    // fresh "Used By" counts — records may have changed since login
    this.service.load().catch((err: unknown) => this.toastError(err));
    this.form.controls.type.valueChanges.subscribe((type) => {
      this.valueMax = (type && this.service.typeInfo(type)?.maxLength) || VALUE_MAX;
      this.form.controls.value.updateValueAndValidity({ emitEvent: false });
    });
  }

  /** Length and number checks that depend on the picked type. */
  private valueRules(control: AbstractControl): ValidationErrors | null {
    const raw = String(control.value ?? '').trim();
    if (!raw) return null;
    const type = this.form?.controls.type.value;
    const info = type ? this.service.typeInfo(type) : undefined;
    if (raw.length > (info?.maxLength || VALUE_MAX)) return { maxlength: true };
    if (info?.numeric) {
      const n = Number(raw);
      if (Number.isNaN(n) || n < 0 || n > 100) return { number: true };
    }
    return null;
  }

  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  openDialog(row?: LookupRow): void {
    const type = (row?.type ?? (this.applied()['selectedType'] as LookupType | null)) || null;
    this.editId = row?.id ?? null;
    this.systemLocked = !!row?.isSystem;
    this.inUseLocked = !row?.isSystem && (row?.inUse ?? 0) > 0;
    this.submitted = false;
    this.form.reset({
      type,
      value: row?.value ?? '',
      sortOrder: row?.sortOrder ?? null,
      status: row?.status ?? StatusConstant.ACTIVE,
    });
    // the type of a saved value never changes
    if (row) this.form.controls.type.disable();
    else this.form.controls.type.enable();
    if (this.systemLocked || this.inUseLocked) this.form.controls.value.disable();
    else this.form.controls.value.enable();
    if (this.systemLocked) this.form.controls.status.disable();
    else this.form.controls.status.enable();
    this.dialogOpen.set(true);
  }

  save(): void {
    this.submitted = true;
    const raw = this.form.getRawValue();
    const type = raw.type;
    let value = (raw.value ?? '').trim();
    if (type && this.service.typeInfo(type)?.numeric && value && !Number.isNaN(Number(value))) {
      value = String(Number(value));
    }
    const valueControl = this.form.controls.value;
    if (
      type &&
      value &&
      valueControl.enabled &&
      this.service.isTaken(type, value, this.editId ?? undefined)
    ) {
      valueControl.setErrors({ duplicate: true });
    }
    // a disabled control is never "invalid", so check the enabled ones
    if (!type || !value || valueControl.errors || this.form.controls.sortOrder.invalid) return;
    if (this.saving()) return;

    const body = {
      value,
      sortOrder: raw.sortOrder,
      status: (raw.status ?? StatusConstant.ACTIVE) as LookupStatus,
    };
    const editing = this.editId !== null;
    const request =
      this.editId !== null
        ? this.service.update(this.editId, body)
        : this.service.create({ type, ...body });
    this.saving.set(true);
    request
      .then(() => {
        this.dialogOpen.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.master.data'),
          detail: this.translate.instant(
            editing ? 'app.label.lookup.updated' : 'app.label.lookup.saved',
          ),
        });
      })
      .catch((err: unknown) => this.toastError(err))
      .finally(() => this.saving.set(false));
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.master.data'),
      detail: apiError(err),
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
    const row = event.row as LookupRow;
    if (event.action === ActionConstant.EDIT) {
      this.openDialog(row);
    } else if (event.action === ActionConstant.DELETE) {
      this.confirmDelete(row);
    }
  }

  private warn(key: string): void {
    this.messageService.add({
      severity: 'warn',
      summary: this.translate.instant('app.label.master.data'),
      detail: this.translate.instant(key),
    });
  }

  private confirmDelete(row: LookupRow): void {
    // built-in values and values records use can't be deleted (the server says so too)
    if (row.isSystem) {
      this.warn('app.error.lookup.system');
      return;
    }
    if (row.inUse > 0) {
      this.warn('app.error.lookup.in.use');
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
        this.service
          .delete(row.id)
          .then(() =>
            this.messageService.add({
              severity: 'success',
              summary: this.translate.instant('app.label.master.data'),
              detail: this.translate.instant('app.label.lookup.deleted'),
            }),
          )
          .catch((err: unknown) => this.toastError(err));
      },
    );
  }
}
