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
import { InputNumberModule } from 'primeng/inputnumber';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { PackUnitService } from '@/core/service/pack-unit.service';
import { LookupService } from '@/core/service/lookup.service';
import { apiError } from '@/core/service/api.service';
import {
  CreatePackUnitRequest,
  PackUnit,
  packUnitLabel,
} from '@/core/interface/pack-unit.interface';
import { CommonTableConfig, TableAction } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { SelectOption } from '@/core/interface/select-option.interface';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

/** A pack size enriched with the columns the table shows. */
interface PackUnitRow extends PackUnit {
  name: string;
  actions: TableAction[];
}

/** Pack Size master: list + add/edit in a popup. */
@Component({
  selector: 'app-pack-unit-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    ReactiveFormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    DialogModule,
    InputNumberModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
    WrapSelectComponent,
  ],
  templateUrl: './pack-unit-list.component.html',
  styleUrl: './pack-unit-list.component.scss',
})
export class PackUnitListComponent {
  private readonly service = inject(PackUnitService);
  private readonly lookupService = inject(LookupService);
  private readonly fb = inject(FormBuilder);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly buttons = [ExportAction.NEW];

  /** Filter choices: every pack type / base unit in the lookup master. */
  readonly packTypeOptions: SelectOption<string | number>[] =
    this.lookupService.filterOptions('PACK_TYPE');
  readonly baseUnitOptions: SelectOption<string | number>[] =
    this.lookupService.filterOptions('BASE_UNIT');

  filters: Record<string, unknown> = { packType: null, baseUnit: null };
  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'packType',
      label: 'app.label.pack.type',
      type: 'select',
      options: this.packTypeOptions,
      placeholder: 'app.placeholder.pack.type',
    },
    {
      key: 'baseUnit',
      label: 'app.label.base.unit',
      type: 'select',
      options: this.baseUnitOptions,
      placeholder: 'app.placeholder.base.unit',
    },
  ];
  private readonly applied = signal<Record<string, unknown>>({ ...this.filters });

  readonly rows = computed<PackUnitRow[]>(() => {
    const { packType, baseUnit } = this.applied();
    return this.service
      .items()
      .filter((u) => (!packType || u.packType === packType) && (!baseUnit || u.baseUnit === baseUnit))
      .map((u) => ({
        ...u,
        name: packUnitLabel(u),
        actions: [
          { buttonId: ActionConstant.EDIT, icon: 'pi pi-pencil', severity: 'info', type: 'BUTTON' },
          { buttonId: ActionConstant.DELETE, icon: 'pi pi-trash', severity: 'danger', type: 'BUTTON' },
        ],
      }));
  });

  readonly TABLE_CONFIG: CommonTableConfig = {
    tableId: 'PACK_UNITS',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      name: 'app.label.pack.size',
      packType: 'app.label.pack.type',
      quantity: 'app.label.quantity',
      baseUnit: 'app.label.base.unit',
    },
    iconToHeader: { name: 'pi pi-box' },
  };

  // ── Add / Edit popup ─────────────────────────────────────
  readonly dialogOpen = signal(false);
  /** Popup choices: active values (+ the edited pack size's own, if since deactivated). */
  formPackTypeOptions: SelectOption<string | number>[] = [];
  formBaseUnitOptions: SelectOption<string | number>[] = [];
  editId: number | null = null;
  submitted = false;
  readonly saving = signal(false);

  readonly form = this.fb.group({
    packType: [null as string | null, Validators.required],
    quantity: [null as number | null, [Validators.required, Validators.min(1)]],
    baseUnit: [null as string | null, Validators.required],
  });

  /** Live preview of the name, e.g. "Strip of 10 Tablets". */
  get preview(): string {
    const { packType, quantity, baseUnit } = this.form.getRawValue();
    return packType && quantity && baseUnit
      ? packUnitLabel({ packType, quantity, baseUnit })
      : '';
  }

  hasError(field: string, error = 'required'): boolean {
    return this.submitted && !!this.form.get(field)?.hasError(error);
  }

  openDialog(unit?: PackUnit): void {
    this.editId = unit?.id ?? null;
    this.formPackTypeOptions = this.lookupService.optionsWith('PACK_TYPE', unit?.packType);
    this.formBaseUnitOptions = this.lookupService.optionsWith('BASE_UNIT', unit?.baseUnit);
    this.submitted = false;
    this.form.reset({
      packType: unit?.packType ?? null,
      quantity: unit?.quantity ?? null,
      baseUnit: unit?.baseUnit ?? null,
    });
    this.dialogOpen.set(true);
  }

  save(): void {
    this.submitted = true;
    const value = this.form.getRawValue() as CreatePackUnitRequest;
    if (this.form.valid && this.service.isTaken(value, this.editId ?? undefined)) {
      this.form.get('quantity')?.setErrors({ duplicate: true });
    }
    if (this.form.invalid || this.saving()) return;

    const isEdit = this.editId !== null;
    const request =
      this.editId !== null
        ? this.service.update(this.editId, value)
        : this.service.create(value);
    this.saving.set(true);
    request
      .then(() => {
        this.dialogOpen.set(false);
        this.messageService.add({
          severity: 'success',
          summary: this.translate.instant('app.label.pack.size'),
          detail: this.translate.instant(
            isEdit ? 'app.label.pack.size.updated' : 'app.label.pack.size.saved',
          ),
        });
      })
      .catch((err: unknown) => this.toastError(err))
      .finally(() => this.saving.set(false));
  }

  private toastError(err: unknown): void {
    this.messageService.add({
      severity: 'error',
      summary: this.translate.instant('app.label.pack.size'),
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
    const row = event.row as PackUnitRow;
    if (event.action === ActionConstant.EDIT) {
      this.openDialog(row);
    } else if (event.action === ActionConstant.DELETE) {
      this.confirmDelete(row);
    }
  }

  private confirmDelete(row: PackUnitRow): void {
    // a pack size used by medicines cannot be deleted
    if (row.medicineCount > 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translate.instant('app.label.pack.size'),
        detail: this.translate.instant('app.error.pack.size.in.use'),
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
        this.service
          .delete(row.id)
          .then(() =>
            this.messageService.add({
              severity: 'success',
              summary: this.translate.instant('app.label.pack.size'),
              detail: this.translate.instant('app.label.pack.size.deleted'),
            }),
          )
          .catch((err: unknown) => this.toastError(err));
      },
    );
  }
}
