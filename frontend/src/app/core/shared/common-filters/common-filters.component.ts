import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FilterField } from '@/core/interface/common-filter-config';
import { WrapDatepickerComponent } from '../wrap-datepicker/wrap-datepicker.component';

/**
 * Shared, config-driven filter bar — the "Filters" header + field grid +
 * Reset/Search used on every list screen. Pass `[fields]` describing each
 * control and `[(value)]` for the filter model; handle `(search)`/`(reset)`
 * to apply filtering. Export buttons stay page-owned: project them into the
 * header via `<app-common-filters>…export buttons…</app-common-filters>`.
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
    SelectModule,
    WrapDatepickerComponent,
  ],
  templateUrl: './common-filters.component.html',
  styleUrl: './common-filters.component.scss',
})
export class CommonFiltersComponent {
  @Input() fields: FilterField[] = [];
  @Input() value: Record<string, unknown> = {};
  @Output() valueChange = new EventEmitter<Record<string, unknown>>();

  /** Show the Reset / Search button group (default true). */
  @Input() showActions = true;

  @Output() search = new EventEmitter<Record<string, unknown>>();
  @Output() reset = new EventEmitter<void>();

  onFieldChange(key: string, val: unknown): void {
    this.value = { ...this.value, [key]: val };
    this.valueChange.emit(this.value);
  }

  onSearch(): void {
    this.search.emit(this.value);
  }

  onReset(): void {
    const cleared: Record<string, unknown> = { ...this.value };
    for (const f of this.fields) {
      cleared[f.key] = f.type === 'text' ? '' : null;
    }
    this.value = cleared;
    this.valueChange.emit(this.value);
    this.reset.emit();
  }
}
