import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonFiltersComponent } from '@/core/shared/common-filters/common-filters.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { FilterField } from '@/core/interface/common-filter-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { AppDialogService } from '@/core/service/app-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';
import { DiscountService } from '@/core/service/discount.service';
import {
  DiscountRule,
  DiscountScope,
  DiscountStatus,
  DiscountType,
  RoleDiscountCap,
} from '@/core/interface/discount.interface';
import { SelectOption } from '@/core/interface/select-option.interface';
import {
  DiscountStatusEnum,
  DiscountTypeEnum,
} from '@/core/constrains/discount.constant';

type DiscountRuleRow = DiscountRule & {
  validFromDisplay: string;
  validToDisplay: string;
};

@Component({
  selector: 'app-discount-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ToastModule,
    ButtonModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonFiltersComponent,
    CommonExportComponent,
  ],
  templateUrl: './discount-list.component.html',
  styleUrl: './discount-list.component.scss',
})
export class DiscountListComponent {
  private readonly service = inject(DiscountService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly datePipe = new DatePipe('en-US');

  private decorate(rows: DiscountRule[]): DiscountRuleRow[] {
    return rows.map((r) => ({
      ...r,
      validFromDisplay:
        this.datePipe.transform(r.validFrom, 'dd-MMM-yyyy') ?? '',
      validToDisplay: this.datePipe.transform(r.validTo, 'dd-MMM-yyyy') ?? '',
    }));
  }

  // ── Filter state ──────────────────────────────────
  /** Filter model bound to the shared `app-common-filters` bar. */
  filters: Record<string, unknown> = {
    searchName: '',
    selectedScope: null,
    selectedType: null,
    selectedStatus: null,
  };

  readonly scopeOptions: SelectOption<DiscountScope>[] = [
    { label: 'Item', value: 'Item' },
    { label: 'Category', value: 'Category' },
    { label: 'Customer', value: 'Customer' },
    { label: 'Bill', value: 'Bill' },
  ];
  readonly typeOptions: SelectOption<DiscountType>[] = [
    { label: 'Percentage', value: DiscountTypeEnum.PERCENTAGE },
    { label: 'Flat ₹', value: DiscountTypeEnum.FLAT },
    { label: 'Buy X Get Y', value: DiscountTypeEnum.BUY_X_GET_Y },
  ];
  readonly statusOptions: SelectOption<DiscountStatus>[] = [
    { label: 'Active', value: DiscountStatusEnum.ACTIVE },
    { label: 'Inactive', value: DiscountStatusEnum.INACTIVE },
    { label: 'Scheduled', value: DiscountStatusEnum.SCHEDULED },
    { label: 'Expired', value: DiscountStatusEnum.EXPIRED },
  ];

  readonly FILTER_FIELDS: FilterField[] = [
    {
      key: 'searchName',
      label: 'app.label.rule.name',
      type: 'text',
      placeholder: 'app.placeholder.rule.name',
    },
    {
      key: 'selectedScope',
      label: 'app.label.scope',
      type: 'select',
      placeholder: 'app.placeholder.scope',
      options: this.scopeOptions,
    },
    {
      key: 'selectedType',
      label: 'app.label.discount.type',
      type: 'select',
      placeholder: 'app.placeholder.discount.type',
      options: this.typeOptions,
    },
    {
      key: 'selectedStatus',
      label: 'app.label.status',
      type: 'select',
      placeholder: 'app.placeholder.status',
      options: this.statusOptions,
    },
  ];

  readonly rules = signal<DiscountRuleRow[]>(
    this.decorate(this.service.getAll()),
  );
  readonly roleCaps: RoleDiscountCap[] = this.service.getRoleCaps();

  readonly RULES_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'discount-rules',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      ruleName: 'app.label.rule.name',
      scope: 'app.label.scope',
      targetRef: 'app.label.target',
      discountType: 'app.label.discount.type',
      discountValue: 'app.label.discount.value',
      capAmount: 'app.label.cap.amount',
      minBillAmount: 'app.label.min.bill',
      validFromDisplay: 'app.label.valid.from',
      validToDisplay: 'app.label.valid.to',
      requiresApproval: 'app.label.approval',
      status: 'app.label.status',
    },
    avatarKey: 'ruleName',
    mobileHeader: [
      { key: 'ruleName', position: 'left' },
      { key: 'scope', position: 'left' },
      { key: 'status', position: 'right' },
    ],
    mobileSubHeader: {
      targetRef: 'app.label.target',
      discountType: 'app.label.discount.type',
      discountValue: 'app.label.discount.value',
      capAmount: 'app.label.cap.amount',
      minBillAmount: 'app.label.min.bill',
      validFromDisplay: 'app.label.valid.from',
      validToDisplay: 'app.label.valid.to',
      requiresApproval: 'app.label.approval',
    },
    tagColumns: ['status'],
    formattedColumns: { currency: ['capAmount', 'minBillAmount'] },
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

  readonly ROLE_CAPS_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'discount-role-caps',
    dataKey: 'role',
    hasAccordian: false,
    desktopColumns: {
      role: 'app.label.role',
      maxDiscountPct: 'app.label.max.discount.pct',
      maxDiscountAmount: 'app.label.max.discount.amount',
      requiresApprovalAbove: 'app.label.approval.above.cap',
    },
    avatarKey: 'role',
    mobileHeader: [
      { key: 'role', position: 'left' },
      { key: 'maxDiscountPct', position: 'right' },
    ],
    mobileSubHeader: {
      maxDiscountAmount: 'app.label.max.discount.amount',
      requiresApprovalAbove: 'app.label.approval.above.cap',
    },
    formattedColumns: { currency: ['maxDiscountAmount'] },
  };

  private refresh(): void {
    this.rules.set(this.decorate(this.applyFilters(this.service.getAll())));
  }

  private applyFilters(rows: DiscountRule[]): DiscountRule[] {
    const name = ((this.filters['searchName'] as string) || '')
      .trim()
      .toLowerCase();
    const scope =
      (this.filters['selectedScope'] as DiscountScope | null) ?? null;
    const type = (this.filters['selectedType'] as DiscountType | null) ?? null;
    const status =
      (this.filters['selectedStatus'] as DiscountStatus | null) ?? null;
    return rows.filter((r) => {
      if (name && !r.ruleName.toLowerCase().includes(name)) return false;
      if (scope && r.scope !== scope) return false;
      if (type && r.discountType !== type) return false;
      if (status && r.status !== status) return false;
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

  // ── Summary cards ─────────────────────────────────────
  readonly activeCount = computed(
    () =>
      this.service
        .getAll()
        .filter((r) => r.status === DiscountStatusEnum.ACTIVE).length,
  );

  readonly scheduledCount = computed(
    () =>
      this.service
        .getAll()
        .filter((r) => r.status === DiscountStatusEnum.SCHEDULED).length,
  );

  readonly expiredCount = computed(
    () =>
      this.service
        .getAll()
        .filter((r) => r.status === DiscountStatusEnum.EXPIRED).length,
  );

  readonly approvalCount = computed(
    () => this.service.getAll().filter((r) => r.requiresApproval).length,
  );

  addRule(): void {
    this.router.navigate(['/discount/create']);
  }

  editRule(row: DiscountRule): void {
    this.router.navigate(['/discount/edit', row.id]);
  }

  confirmRemove(row: DiscountRule): void {
    if (row.inUse) {
      this.appDialogService.open(
        ConfirmDialogComponent,
        {
          styleClass: 'confirm-dialog warning',
          data: {
            header: this.translate.instant('app.label.confirmation'),
            headerIcon: 'fa-solid fa-triangle-exclamation fa-shake',
            message: this.translate.instant('app.error.discount.in.use'),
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

  private deactivate(row: DiscountRule): void {
    this.service.deactivate(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.discount'),
      detail: this.translate.instant('app.label.discount.deactivated'),
    });
  }

  private remove(row: DiscountRule): void {
    this.service.delete(row.id);
    this.refresh();
    this.messageService.add({
      severity: 'success',
      summary: this.translate.instant('app.title.discount'),
      detail: this.translate.instant('app.label.discount.deleted'),
    });
  }

  handleAction(event: { action: string; row: DiscountRule }): void {
    switch (event.action) {
      case ActionConstant.EDIT:
        this.editRule(event.row);
        break;
      case ActionConstant.DELETE:
        this.confirmRemove(event.row);
        break;
    }
  }

  trackById(_: number, row: DiscountRule): number {
    return row.id;
  }

  onExport(): void {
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
