import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Location, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { SelectModule } from 'primeng/select';
import { BreadcrumbsComponent } from '@/core/shared/breadcrumbs/breadcrumbs.component';
import { CommonTableComponent } from '@/core/shared/common-table/common-table.component';
import { CommonStatsComponent } from '@/core/shared/common-stats/common-stats.component';
import { CommonExportComponent } from '@/core/shared/common-export/common-export.component';
import { CommonTableConfig } from '@/core/interface/common-table-config';
import { StatCard } from '@/core/interface/common-stat-config';
import { ActionConstant } from '@/core/constrains/action-constant';
import { ExportAction } from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';
import { PurchaseService } from '@/core/service/purchase.service';
import { MatchRow } from '@/core/interface/purchase.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

@Component({
  selector: 'app-purchase-invoice',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    FormsModule,
    TranslatePipe,
    ToastModule,
    SelectModule,
    BreadcrumbsComponent,
    CommonTableComponent,
    CommonStatsComponent,
    CommonExportComponent,
  ],
  templateUrl: './purchase-invoice.component.html',
  styleUrl: './purchase-invoice.component.scss',
})
export class PurchaseInvoiceComponent {
  private readonly service = inject(PurchaseService);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly location = inject(Location);
  private readonly layoutService = inject(LayoutService);

  /** Export-bar actions for the match list card. */
  readonly buttons = [ExportAction.POST_PAYABLE];

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly poOptions: SelectOption<number>[] = this.service
    .getMatchablePOs()
    .map((o) => ({ label: `${o.poNumber} — ${o.supplierName}`, value: o.id }));

  readonly selectedPoId = signal<number | null>(null);

  readonly rows = computed<MatchRow[]>(() => {
    const id = this.selectedPoId();
    return id === null ? [] : this.service.getMatchRows(id);
  });

  readonly MATCH_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'three-way-match-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      medicineName: 'app.label.medicine',
      poQty: 'app.label.po.qty',
      grnQty: 'app.label.grn.qty',
      invoiceQty: 'app.label.invoice.qty',
      poRate: 'app.label.po.rate',
      invoiceRate: 'app.label.invoice.rate',
      poGstLabel: 'app.label.gst.slab',
      matchStatus: 'app.label.match.status',
    },
    avatarKey: 'medicineName',
    mobileHeader: [
      { key: 'medicineName', position: 'left' },
      { key: 'matchStatus', position: 'right' },
    ],
    mobileSubHeader: {
      poQty: 'app.label.po.qty',
      grnQty: 'app.label.grn.qty',
      invoiceQty: 'app.label.invoice.qty',
      poRate: 'app.label.po.rate',
      invoiceRate: 'app.label.invoice.rate',
      poGstLabel: 'app.label.gst.slab',
    },
    tagColumns: ['matchStatus'],
    formattedColumns: { currency: ['poRate', 'invoiceRate'] },
  };

  readonly tableData = computed(() =>
    this.rows().map((row, index) => ({
      ...row,
      id: index,
      poGstLabel: `${row.poGst}%`,
      matchStatus: row.matched ? 'Matched' : 'Mismatch',
    })),
  );

  readonly matchedCount = computed(
    () => this.rows().filter((r) => r.matched).length,
  );
  readonly mismatchCount = computed(
    () => this.rows().filter((r) => !r.matched).length,
  );
  readonly allMatched = computed(
    () => this.rows().length > 0 && this.mismatchCount() === 0,
  );

  readonly stats = computed<StatCard[]>(() => [
    {
      label: 'app.label.matched.lines',
      value: this.matchedCount(),
      icon: 'pi pi-check-circle',
      variant: 'success',
    },
    {
      label: 'app.label.mismatch.lines',
      value: this.mismatchCount(),
      icon: 'pi pi-exclamation-triangle',
      variant: 'danger',
    },
  ]);

  onPoChange(id: number | null): void {
    this.selectedPoId.set(id);
  }

  onExport(action: string): void {
    if (action === ExportAction.POST_PAYABLE) {
      this.postPayable();
    }
  }

  postPayable(): void {
    if (this.selectedPoId() === null) return;
    this.messageService.add({
      severity: this.allMatched() ? 'success' : 'warn',
      summary: this.translate.instant('app.title.three.way.match'),
      detail: this.translate.instant(
        this.allMatched()
          ? 'app.label.payable.posted'
          : 'app.label.payable.review',
      ),
    });
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }
}
