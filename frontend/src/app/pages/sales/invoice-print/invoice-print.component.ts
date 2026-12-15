import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { SettingsService } from '@/core/service/settings.service';
import { SaleItem, SalesInvoice } from '@/core/interface/sales.interface';
import { amountInWords } from '@/core/utils/amount-in-words';
import { InvoiceStatus } from '@/core/constrains/sales.constant';

/**
 * A5 landscape tax invoice (cash memo), black on white, laid out like the
 * store's printed bill. Rendered on the invoice view page; the page's Print
 * button calls window.print() and the print CSS here hides the app shell so
 * only this sheet prints.
 */
@Component({
  selector: 'app-invoice-print',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  // print rules must reach the app shell (topbar, sidebar …), so not encapsulated
  encapsulation: ViewEncapsulation.None,
  imports: [DatePipe, DecimalPipe, TranslatePipe],
  templateUrl: './invoice-print.component.html',
  styleUrl: './invoice-print.component.scss',
})
export class InvoicePrintComponent {
  private readonly settings = inject(SettingsService);

  readonly invoice = input.required<SalesInvoice>();

  readonly store = computed(() => this.settings.getProfile());

  readonly cancelled = computed(
    () => this.invoice().status === InvoiceStatus.CANCELLED,
  );

  /** Bill discount + line discounts. */
  readonly discount = computed(() => {
    const inv = this.invoice();
    return Math.round((inv.itemDiscount + inv.billDiscount) * 100) / 100;
  });

  readonly words = computed(() => amountInWords(this.invoice().grandTotal));

  /** Printed time comes from when the bill was saved. */
  readonly printedAt = computed(
    () => this.invoice().createdAt || this.invoice().invoiceDate,
  );

  /** "10's" for a strip of 10; the pack type for bottles / tubes. */
  packOf(item: SaleItem): string {
    const size = item.unitsPerPack ?? 1;
    return size > 1 ? `${size}'s` : (item.packType ?? '');
  }

  halfRate(rate: number): number {
    return rate / 2;
  }
}
