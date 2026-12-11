import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { Location } from '@angular/common';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
} from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { TagModule } from 'primeng/tag';
import { DialogModule } from 'primeng/dialog';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { ActionConstant } from '@/core/constrains/action-constant';
import { WrapDatepickerComponent } from '@/core/shared/wrap-datepicker/wrap-datepicker.component';
import { InventoryService } from '@/core/service/inventory.service';
import { PhysicalCountLine } from '@/core/interface/inventory.interface';

/** A count line as a plain table row: the domain line plus the table `dataKey`. */
type PhysicalCountRow = PhysicalCountLine & { id: number };

@Component({
  selector: 'app-physical-count',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    FormsModule,
    TranslatePipe,
    ToastModule,
    ButtonModule,
    InputNumberModule,
    TagModule,
    DialogModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
    WrapDatepickerComponent,
  ],
  templateUrl: './physical-count.component.html',
  styleUrl: './physical-count.component.scss',
})
export class PhysicalCountComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(InventoryService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly location = inject(Location);

  countDate: Date = new Date(2026, 6, 9);

  readonly form: FormGroup = this.fb.group({
    lines: this.fb.array(
      this.service.getCountLines().map((line) =>
        this.fb.group({
          medicineName: [line.medicineName],
          batchNo: [line.batchNo],
          systemQty: [line.systemQty],
          physicalQty: [line.physicalQty],
        }),
      ),
    ),
  });

  get lines(): FormArray {
    return this.form.get('lines') as FormArray;
  }

  /**
   * Plain-object rows consumed by the config-driven edit table. Config-mode
   * reads/writes `row[field]` directly (not FormControls), so we give it real
   * objects carrying an `id` (the config `dataKey`) plus every column field.
   */
  readonly lineRows: PhysicalCountRow[] = this.service
    .getCountLines()
    .map((line, i) => ({ id: i + 1, ...line }));

  variance(index: number): number {
    const group = this.lines.at(index);
    const system = Number(group.get('systemQty')?.value ?? 0);
    const physical = Number(group.get('physicalQty')?.value ?? 0);
    return physical - system;
  }

  varianceSeverity(index: number): 'success' | 'warn' | 'danger' {
    const v = this.variance(index);
    if (v === 0) return 'success';
    return v > 0 ? 'warn' : 'danger';
  }

  /** Lines whose physical quantity differs from the system snapshot. */
  varianceCount(): number {
    return this.lineRows.filter((r) => r.variance !== 0).length;
  }

  /** Whether the Post Reconciliation pop-up is open. */
  readonly postOpen = signal(false);

  post(): void {
    this.postOpen.set(false);
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.physical.count'),
      detail:
        this.varianceCount() === 0
          ? this.translate.instant('app.label.reconciliation.zero')
          : this.translate.instant('app.label.reconciliation.posted'),
    });
  }

  reset(): void {
    this.lineRows.forEach((r) => {
      r.physicalQty = r.systemQty;
      r.variance = 0;
    });
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }

  public readonly MEDICINE_STOCK_ADJUSTMENT_LIST = {
    tableId: 'MEDICINE_STOCK_ADJUSTMENT_LIST',
    dataKey: 'id',
    columns: [
      {
        field: 'medicineName',
        header: 'app.label.medicine',
        readonly: true,
        width: '32%',
      },
      {
        field: 'batchNo',
        header: 'app.label.batch',
        readonly: true,
        width: '18%',
      },
      {
        field: 'systemQty',
        header: 'app.label.system.qty',
        type: 'number',
        readonly: true,
        align: 'right',
        width: '16%',
      },
      {
        field: 'physicalQty',
        header: 'app.label.physical.qty',
        type: 'number',
        min: 0,
        align: 'right',
        width: '18%',
      },
      {
        field: 'variance',
        header: 'app.label.variance',
        type: 'tag',
        align: 'center',
        width: '16%',
      },
    ],
  };

  handleAction(event: { action: string; row: PhysicalCountRow }): void {
    // Config-mode edits the plain row object directly; recompute the
    // derived variance whenever a row is saved.
    if (event.action === ActionConstant.SAVE_INIT && event.row) {
      event.row.variance =
        Number(event.row.physicalQty ?? 0) - Number(event.row.systemQty ?? 0);
    }
  }
}
