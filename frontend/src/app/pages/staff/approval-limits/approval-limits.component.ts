import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonEditTableComponent } from '@/core/shared/common-edit-table/common-edit-table.component';
import { UserAccessService } from '@/core/service/user-access.service';
import { ApprovalLimit } from '@/core/interface/user-access.interface';

@Component({
  selector: 'app-approval-limits',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    ButtonModule,
    BreadcrumbsComponent,
    CommonEditTableComponent,
  ],
  templateUrl: './approval-limits.component.html',
  styleUrl: './approval-limits.component.scss',
})
export class ApprovalLimitsComponent {
  private readonly service = inject(UserAccessService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);

  // Deep clone so grid edits stay local until Save is pressed.
  readonly limits = signal<ApprovalLimit[]>(
    this.service.getApprovalLimits().map((l) => ({ ...l })),
  );

  readonly APPROVAL_LIMITS_CONFIG = {
    tableId: 'APPROVAL_LIMITS',
    dataKey: 'roleName',
    columns: [
      {
        field: 'roleName',
        header: 'app.label.role',
        readonly: true,
        width: '20%',
      },
      {
        field: 'maxDiscountPercent',
        header: 'app.label.max.discount.pct',
        type: 'number',
        min: 0,
      },
      {
        field: 'maxPoValue',
        header: 'app.label.max.po.value',
        type: 'number',
        min: 0,
      },
      {
        field: 'maxSalesReturnRefund',
        header: 'app.label.max.sales.return.refund',
        type: 'number',
        min: 0,
      },
      {
        field: 'maxStockAdjustmentQty',
        header: 'app.label.max.stock.adjustment.qty',
        type: 'number',
        min: 0,
      },
    ],
  };

  /** All four limits must be zero or positive. */
  private isValid(): boolean {
    return this.limits().every(
      (l) =>
        (l.maxDiscountPercent ?? -1) >= 0 &&
        (l.maxPoValue ?? -1) >= 0 &&
        (l.maxSalesReturnRefund ?? -1) >= 0 &&
        (l.maxStockAdjustmentQty ?? -1) >= 0,
    );
  }

  save(): void {
    if (!this.isValid()) {
      this.messageService.add({
        severity: 'error',
        summary: this.translate.instant('app.title.approval.limits'),
        detail: this.translate.instant('app.error.invalid.form'),
      });
      return;
    }
    this.service.saveApprovalLimits(this.limits());
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.approval.limits'),
      detail: this.translate.instant('app.label.approval.limits.saved'),
    });
  }
}
