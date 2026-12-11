import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  inject,
} from '@angular/core';
import { NgClass } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-footer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, TranslatePipe],
  template: `
    <footer>
      <div class="grid align-items-center">
        <div
          class="col-12 md:col-12 text-center text-sm"
          [ngClass]="{ 'text-xs': isMobile }"
        >
          {{ year }} &copy; Pharmora {{ 'app.label.rights.reserved' | translate }}
        </div>
      </div>
    </footer>
  `,
})
export class AppFooterComponent {
  year = new Date().getFullYear();
  isMobile = window.innerWidth < 768;

  private readonly cdr = inject(ChangeDetectorRef);

  @HostListener('window:resize')
  onResize() {
    this.isMobile = window.innerWidth < 768;
    this.cdr.markForCheck();
  }
}
