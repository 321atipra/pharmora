import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  signal,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { FilterField } from '@/core/interface/common-filter-config';
import { WrapDatepickerComponent } from '../wrap-datepicker/wrap-datepicker.component';
import { WrapSelectComponent } from '../wrap-select/wrap-select.component';

/**
 * Shared, config-driven filter bar — a collapsible ("accordion") "Filters"
 * header + field grid + Reset/Search used on every list screen. Click the
 * header to expand/collapse the fields; a badge shows how many filters are
 * active while collapsed. Pass `[fields]` describing each control and
 * `[(value)]` for the filter model; handle `(search)`/`(reset)` to apply
 * filtering. Export buttons stay page-owned: project them into the component
 * via `<app-common-filters>…export buttons…</app-common-filters>`.
 */
@Component({
  selector: 'app-common-filters',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    FormsModule,
    TranslatePipe,
    ButtonModule,
    InputTextModule,
    DialogModule,
    WrapDatepickerComponent,
    WrapSelectComponent,
  ],
  templateUrl: './common-filters.component.html',
  styleUrl: './common-filters.component.scss',
})
export class CommonFiltersComponent {
  /**
   * PrimeFlex span of one default filter field (12 / 3 = 4 fields per row).
   * The template's default column class and the Reset/Search leftover maths
   * both derive from this — change it here only, never in one place.
   */
  private static readonly FIELD_SPAN = 3;

  /** Default column class for a field that does not set its own `colClass`. */
  readonly defaultColClass = `col-12 md:col-${CommonFiltersComponent.FIELD_SPAN}`;

  private _fields: FilterField[] = [];
  @Input() set fields(value: FilterField[]) {
    this._fields = value ?? [];
    this.recomputeActive();
  }
  get fields(): FilterField[] {
    return this._fields;
  }

  private _value: Record<string, unknown> = {};
  @Input() set value(value: Record<string, unknown>) {
    this._value = value ?? {};
    this.recomputeActive();
  }
  get value(): Record<string, unknown> {
    return this._value;
  }

  @Output() valueChange = new EventEmitter<Record<string, unknown>>();

  /**
   * 'accordion' (default): full-width Filters bar that expands the fields.
   * 'popup': a compact Filters button that opens the fields in a pop-up.
   */
  @Input() mode: 'accordion' | 'popup' = 'accordion';

  /** Popup mode: whether the filter dialog is open. */
  readonly popupOpen = signal(false);

  /** Show the Reset / Search button group (default true). */
  @Input() showActions = true;

  /** Render the fields collapsed on first paint (default: expanded). */
  @Input() set startCollapsed(collapsed: boolean) {
    this.expanded.set(!collapsed);
  }

  /** Gap below the Filters header when expanded (CSS length; e.g. '0.5rem'). */
  @Input() gap = '0.5rem';
  /** Gap below the Filters header when collapsed (spacing to the next section). */
  @Input() collapsedGap = '0.5rem';

  @Output() search = new EventEmitter<Record<string, unknown>>();
  @Output() reset = new EventEmitter<void>();

  /** Accordion open/closed state (collapsed by default). */
  readonly expanded = signal(false);
  /** How many fields currently hold a value — shown as a badge when collapsed. */
  readonly activeCount = signal(0);
  /**
   * PrimeFlex column class for the Reset/Search cell — sized to fill the
   * leftover of the last field row so the buttons always sit flush-right
   * (fields assumed md:col-3 → 4 per row). e.g. 5 fields leaves 3 used on
   * the last row, so actions span md:col-9.
   */
  readonly actionsColClass = signal('col-12 md:col-9');

  toggle(): void {
    this.expanded.update((open) => !open);
  }

  onFieldChange(key: string, val: unknown): void {
    this.value = { ...this._value, [key]: val };
    this.valueChange.emit(this._value);
  }

  onSearch(): void {
    this.search.emit(this._value);
    this.popupOpen.set(false);
  }

  onReset(): void {
    const cleared: Record<string, unknown> = { ...this._value };
    for (const f of this._fields) {
      cleared[f.key] = f.type === 'text' ? '' : null;
    }
    this.value = cleared;
    this.valueChange.emit(this._value);
    this.reset.emit();
  }

  private recomputeActive(): void {
    const count = this._fields.filter((f) => {
      const v = this._value[f.key];
      return v !== null && v !== undefined && v !== '';
    }).length;
    this.activeCount.set(count);

    const usedOnLastRow =
      (this._fields.length * CommonFiltersComponent.FIELD_SPAN) % 12;
    const cols = usedOnLastRow === 0 ? 12 : 12 - usedOnLastRow;
    this.actionsColClass.set(`col-12 md:col-${cols}`);
  }
}
