import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  inject,
  Input,
  Output,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { ExportButton } from '@/core/interface/common-export-config';
import {
  DEFAULT_EXPORT_IDS,
  EXPORT_BUTTON_MAP,
} from '@/core/constrains/export.constant';
import { LayoutService } from '@/layout/service/layout.service';

/**
 * Shared, config-driven export-button row — the `.icon-btn` buttons placed
 * above a list table. Pass `[buttons]` as an array of ids (e.g.
 * `[ExportAction.EXCEL, ExportAction.PDF, ExportAction.NEW]`); each id is
 * resolved to its label/icon/colour from `EXPORT_BUTTON_MAP`. Handle
 * `(action)`, which emits the clicked button's id. Defaults to Excel/PDF/CSV.
 *
 * Optionally pass `[title]` (an i18n key) and `[count]` to render a compact
 * "<Title> · <count>" header on the left of the bar (fills the empty top-left
 * above the table); omit both to keep buttons flush-right as before.
 */
@Component({
  selector: 'app-common-export',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, TranslatePipe],
  templateUrl: './common-export.component.html',
  styleUrl: './common-export.component.scss',
})
export class CommonExportComponent {
  /** Button ids to show, in order (e.g. `['EXCEL', 'PDF', 'CSV', 'NEW']`). */
  @Input() set buttons(ids: string[]) {
    this.renderButtons.set(this.resolve(ids));
  }

  /** Resolved buttons rendered by the template. */
  readonly renderButtons = signal<ExportButton[]>(
    this.resolve(DEFAULT_EXPORT_IDS),
  );

  /** Optional left-aligned header title (i18n key) shown above the table. */
  @Input() title?: string;

  /** White buttons with a coloured border, icon and text (default: filled). */
  @Input() outlined = false;

  /** Optional record count rendered as a pill beside the title. */
  @Input() count?: number | null;

  /** Create-type ids drawn as the dark filled "Add New" button when outlined. */
  private static readonly CREATE_IDS = ['NEW', 'NEW_PO', 'POST_PAYABLE'];

  isCreate(id: string): boolean {
    return CommonExportComponent.CREATE_IDS.includes(id);
  }

  /** Emits the clicked button's `id` (e.g. 'EXCEL', 'NEW'). */
  @Output() action = new EventEmitter<string>();

  private readonly layoutService = inject(LayoutService);

  /** True below the desktop breakpoint (991px) — used for responsive styling. */
  get isMobile(): boolean {
    return this.layoutService.isMobile();
  }

  private resolve(ids: string[]): ExportButton[] {
    return (ids ?? [])
      .map((id) => EXPORT_BUTTON_MAP[id])
      .filter((b): b is ExportButton => !!b);
  }
}
