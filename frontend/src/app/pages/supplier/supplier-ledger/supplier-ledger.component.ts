import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe, Location, NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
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
import { SupplierService } from '@/core/service/supplier.service';
import {
  Supplier,
  SupplierLedgerEntry,
} from '@/core/interface/supplier.interface';
import { SelectOption } from '@/core/interface/select-option.interface';

/** Ledger row with a precomputed display date (dd-MMM-yyyy). */
type LedgerRow = SupplierLedgerEntry & { dateDisplay: string };

@Component({
  selector: 'app-supplier-ledger',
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
  templateUrl: './supplier-ledger.component.html',
  styleUrl: './supplier-ledger.component.scss',
})
export class SupplierLedgerComponent implements OnInit {
  private readonly service = inject(SupplierService);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly messageService = inject(MessageService);
  private readonly translate = inject(TranslateService);
  private readonly layoutService = inject(LayoutService);

  /** Export-bar actions for the ledger list card. */
  readonly buttons = [ExportAction.EXCEL, ExportAction.PDF];

  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  readonly LEDGER_TABLE_CONFIG: CommonTableConfig = {
    tableId: 'supplier-ledger-table',
    dataKey: 'id',
    hasAccordian: false,
    desktopColumns: {
      dateDisplay: 'app.label.date',
      txnType: 'app.label.txn.type',
      referenceNo: 'app.label.reference.no',
      debit: 'app.label.debit',
      credit: 'app.label.credit',
      balance: 'app.label.running.balance',
    },
    tagColumns: ['txnType'],
    formattedColumns: { currency: ['debit', 'credit', 'balance'] },
    avatarKey: 'referenceNo',
    mobileHeader: [
      { key: 'referenceNo', position: 'left' },
      { key: 'dateDisplay', position: 'left' },
      { key: 'txnType', position: 'right' },
    ],
    mobileSubHeader: {
      debit: 'app.label.debit',
      credit: 'app.label.credit',
      balance: 'app.label.running.balance',
    },
  };

  private readonly datePipe = new DatePipe('en-US');

  readonly supplierOptions: SelectOption<number>[] = this.service
    .getAll()
    .map((s) => ({ label: s.name, value: s.id }));

  readonly selectedSupplierId = signal<number | null>(null);

  readonly supplier = computed<Supplier | undefined>(() => {
    const id = this.selectedSupplierId();
    return id === null ? undefined : this.service.getById(id);
  });

  readonly entries = computed<LedgerRow[]>(() => {
    const id = this.selectedSupplierId();
    const rows = id === null ? [] : this.service.getLedger(id);
    return rows.map((e) => ({
      ...e,
      dateDisplay: this.datePipe.transform(e.date, 'dd-MMM-yyyy') ?? '',
    }));
  });

  readonly totalDebit = computed(() =>
    this.entries().reduce((sum, e) => sum + e.debit, 0),
  );
  readonly totalCredit = computed(() =>
    this.entries().reduce((sum, e) => sum + e.credit, 0),
  );
  readonly outstanding = computed(
    () => this.supplier()?.outstandingBalance ?? 0,
  );

  readonly stats = computed<StatCard[]>(() => [
    {
      label: 'app.label.outstanding.balance',
      value: this.outstanding(),
      icon: 'pi pi-wallet',
      variant: 'danger',
      currency: true,
    },
    {
      label: 'app.label.total.debit',
      value: this.totalDebit(),
      icon: 'pi pi-arrow-down-left',
      variant: 'primary',
      currency: true,
    },
    {
      label: 'app.label.total.credit',
      value: this.totalCredit(),
      icon: 'pi pi-arrow-up-right',
      variant: 'info',
      currency: true,
    },
  ]);

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.selectedSupplierId.set(Number(idParam));
    }
  }

  onSupplierChange(id: number | null): void {
    this.selectedSupplierId.set(id);
  }

  onBreadcrumbAction(event: { action: string }): void {
    if (event.action === ActionConstant.GO_BACK) {
      this.location.back();
    }
  }

  onExport(_action: string): void {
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
