import {
  ChangeDetectionStrategy,
  Component,
  Input,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { StatCard } from '@/core/interface/common-stat-config';

/**
 * Shared, config-driven KPI/summary-card row placed at the top of a list
 * screen. Pass `[stats]` as a `StatCard[]` (label i18n key, computed value,
 * icon, colour variant); the component renders the `.common-card` grid
 * (per CLAUDE.md §4.1) so every screen's summary cards look identical.
 * Recompute the array (e.g. via a `computed()` signal) and the cards update.
 */
@Component({
  selector: 'app-common-stats',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, TranslatePipe],
  templateUrl: './common-stats.component.html',
})
export class CommonStatsComponent {
  /** Cards to render, in order. */
  @Input() set stats(value: StatCard[]) {
    this.cards.set(value ?? []);
  }

  /**
   * PrimeFlex column class for each card. Defaults to 4-up on desktop,
   * 2-up on tablet, stacked on mobile. Override for a different layout.
   */
  @Input() colClass = 'col-12 sm:col-6 md:col-3';

  /** Soft style: pale icon tile, normal-case label (used on the Dashboard). */
  @Input() soft = false;

  readonly cards = signal<StatCard[]>([]);
}
