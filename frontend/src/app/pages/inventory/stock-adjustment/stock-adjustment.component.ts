import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, Location } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { DialogModule } from 'primeng/dialog';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { WrapSelectComponent } from '@/core/shared/wrap-select/wrap-select.component';
import {
  CommonTableConfig,
  TableAction,
} from '@/core/interface/common-table-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { InventoryService } from '@/core/service/inventory.service';
import { MedicineService } from '@/core/service/medicine.service';
import { BatchService } from '@/core/service/batch.service';
import {
  AdjustmentReason,
  AdjustmentType,
  StockAdjustment,
} from '@/core/interface/inventory.interface';
import { Batch } from '@/core/interface/batch.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import { AdjustmentTypeEnum } from '@/core/constrains/inventory.constant';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';

/**
 * Adjustment row plus the per-row action set consumed by the common table
 * and a preformatted adjustment-date string for display.
 */
type AdjustmentRow = StockAdjustment & {
  actions: TableAction[];
  dateDisplay: string;
};

@Component({
  selector: 'app-stock-adjustment',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    DialogModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    WrapSelectComponent,
  ],
  templateUrl: './stock-adjustment.component.html',
  styleUrl: './stock-adjustment.component.scss',
})
export class StockAdjustmentComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventoryService);
  private readonly medicineService = inject(MedicineService);
  private readonly batchService = inject(BatchService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly location = inject(Location);
  private readonly datePipe = new DatePipe('en-US');

  readonly medicineOptions: SelectOption<number>[] = this.medicineService
    .getAll()
    .map((m) => ({ label: `${m.brandName} (${m.genericName})`, value: m.id }));

  readonly typeOptions: SelectOption<AdjustmentType>[] = [
    { label: 'Increase', value: AdjustmentTypeEnum.INCREASE },
    { label: 'Decrease', value: AdjustmentTypeEnum.DECREASE },
  ];

  readonly reasonOptions: SelectOption<AdjustmentReason>[] = [
    { label: 'Damage', value: 'Damage' },
    { label: 'Theft', value: 'Theft' },
    { label: 'Count Correction', value: 'Count Correction' },
    { label: 'Expiry Write-off', value: 'Expiry Write-off' },
    { label: 'Sample', value: 'Sample' },
  ];

  readonly batchOptions = signal<SelectOption[]>([]);
  readonly adjustments = signal<AdjustmentRow[]>(
    this.toRows(this.service.getAdjustments()),
  );

  readonly ADJUSTMENT_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'STOCK_ADJUSTMENT_LIST',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      adjNumber: 'app.label.adj.number',
      dateDisplay: 'app.label.date',
      medicineName: 'app.label.medicine',
      batchNo: 'app.label.batch',
      type: 'app.label.adjustment.type',
      qty: 'app.label.quantity',
      reason: 'app.label.reason',
      requestedBy: 'app.label.requested.by',
      status: 'app.label.status',
    },
    avatarKey: 'medicineName',
    mobileHeader: [
      { key: 'medicineName', position: 'left' },
      { key: 'adjNumber', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      dateDisplay: 'app.label.date',
      batchNo: 'app.label.batch',
      type: 'app.label.adjustment.type',
      qty: 'app.label.quantity',
      reason: 'app.label.reason',
      requestedBy: 'app.label.requested.by',
    },
    tagColumns: ['type', 'status'],
  };

  /** Attach the approve action only to rows still awaiting approval. */
  private toRows(list: StockAdjustment[]): AdjustmentRow[] {
    return list.map((a) => ({
      ...a,
      dateDisplay: this.datePipe.transform(a.date, 'dd-MMM-yyyy') ?? '',
      actions:
        a.status === StatusConstant.PENDING_APPROVAL
          ? [
              {
                buttonId: ActionConstant.APPROVE,
                icon: 'pi pi-check',
                severity: 'info',
                tooltip: this.translate.instant('app.label.approve'),
                type: 'BUTTON',
              },
              {
                buttonId: ActionConstant.REJECT,
                icon: 'pi pi-times',
                severity: 'danger',
                tooltip: this.translate.instant('app.label.reject'),
                type: 'BUTTON',
              },
            ]
          : [],
    }));
  }

  handleAction(event: { action: string; row: AdjustmentRow }): void {
    if (event.action === ActionConstant.APPROVE) {
      this.confirmApprove(event.row);
    } else if (event.action === ActionConstant.REJECT) {
      this.confirmReject(event.row);
    }
  }

  readonly form: FormGroup = this.fb.group({
    medicineId: [null, Validators.required],
    batchNo: [null, Validators.required],
    type: [AdjustmentTypeEnum.INCREASE as AdjustmentType, Validators.required],
    qty: [null, [Validators.required, Validators.min(1)]],
    reason: [null, Validators.required],
    remarks: [''],
  });

  onMedicineChange(medicineId: number | null): void {
    this.form.get('batchNo')?.setValue(null);
    if (medicineId === null) {
      this.batchOptions.set([]);
      return;
    }
    this.batchOptions.set(
      this.batchService.getByMedicine(medicineId).map((b) => ({
        label: `${b.batchNo} (${b.qtyOnHand} on hand)`,
        value: b.batchNo,
      })),
    );
  }

  hasError(field: string, error = 'required'): boolean {
    const control = this.form.get(field);
    return (
      !!control && control.hasError(error) && (control.dirty || control.touched)
    );
  }

  private selectedBatch(): Batch | undefined {
    const batchNo = this.form.get('batchNo')?.value;
    return this.batchService
      .getAll()
      .find(
        (b) =>
          b.medicineId === this.form.get('medicineId')?.value &&
          b.batchNo === batchNo,
      );
  }

  /** Whether the New Adjustment pop-up is open. */
  readonly entryOpen = signal(false);

  openEntry(): void {
    this.resetForm();
    this.entryOpen.set(true);
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.stock.adjustment'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }

    const raw = this.form.getRawValue();
    const batch = this.selectedBatch();

    // BR-INV-06 — never let a batch go below zero.
    if (
      raw.type === AdjustmentTypeEnum.DECREASE &&
      batch &&
      raw.qty > batch.qtyOnHand
    ) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.stock.adjustment'),
        detail: this.translate.instant('app.error.negative.stock'),
      });
      return;
    }

    const medicine = this.medicineService.getById(raw.medicineId);
    const record = this.service.createAdjustment({
      medicineId: raw.medicineId,
      medicineName: medicine
        ? `${medicine.brandName} (${medicine.genericName})`
        : '',
      batchNo: raw.batchNo,
      type: raw.type,
      qty: raw.qty,
      reason: raw.reason,
      remarks: raw.remarks ?? '',
      requestedBy: 'Inventory Clerk',
    });

    this.adjustments.set(this.toRows(this.service.getAdjustments()));
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.stock.adjustment'),
      detail: this.translate.instant('app.label.adjustment.saved', {
        adj: record.adjNumber,
      }),
    });
    this.resetForm();
    this.entryOpen.set(false);
  }

  resetForm(): void {
    this.form.reset({ type: AdjustmentTypeEnum.INCREASE });
    this.batchOptions.set([]);
  }

  confirmApprove(row: StockAdjustment): void {
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog primary',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          image: 'assets/images/approve.svg',
          message: this.translate.instant('app.error.approve.confirm'),
          submitButton: this.translate.instant('app.label.approve'),
          submitIcon: 'pi pi-check',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.approve(row),
    );
  }

  confirmReject(row: StockAdjustment): void {
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          image: 'assets/images/reject.svg',
          message: this.translate.instant('app.error.reject.confirm'),
          submitButton: this.translate.instant('app.label.reject'),
          submitIcon: 'pi pi-times',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => this.reject(row),
    );
  }

  private reject(row: StockAdjustment): void {
    this.service.rejectAdjustment(row.id);
    this.adjustments.set(this.toRows(this.service.getAdjustments()));
    this.messageService.add({
      severity: 'info',
      summary: this.translate.instant('app.title.stock.adjustment'),
      detail: this.translate.instant('app.label.adjustment.rejected'),
    });
  }

  private approve(row: StockAdjustment): void {
    this.service.approveAdjustment(row.id, 'Store Manager');
    this.adjustments.set(this.toRows(this.service.getAdjustments()));
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.stock.adjustment'),
      detail: this.translate.instant('app.label.adjustment.approved'),
    });
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
