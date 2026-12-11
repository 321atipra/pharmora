import { ActionConstant } from '@/core/constrains/action-constant';
import {
  ChangeDetectionStrategy,
  Component,
  Input,
  Output,
  EventEmitter,
} from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-breadcrumbs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ButtonModule, TranslatePipe],
  templateUrl: './breadcrumbs.component.html',
  styleUrls: ['./breadcrumbs.component.scss'],
})

/**
 * Bread Crumbs Component
 */
export class BreadcrumbsComponent {
  @Input() title?: string;
  @Input() subtitle?: string;
  @Input() backButton: boolean = false;
  /** Show the decorative medicine-bottle picture at the right (desktop). */
  @Input() showArt = false;
  /** Icon class for the tile beside the title (default: the app logo). */
  @Input() icon?: string;

  @Output() actionClick: EventEmitter<any> = new EventEmitter<any>();

  constructor() {}

  backToPrevious(): void {
    this.actionClick.emit({ action: ActionConstant.GO_BACK });
  }
}
