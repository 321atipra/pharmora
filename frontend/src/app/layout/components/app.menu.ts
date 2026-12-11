import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { AppMenuitemComponent } from './app.menuitem';
import { MenuService } from '../service/menu.service';

@Component({
  selector: 'app-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppMenuitemComponent, RouterModule],
  template: `
    <ul class="layout-menu">
      @for (item of model(); track item; let i = $index) {
        @if (!item.separator) {
          <li app-menuitem [item]="item" [index]="i" [root]="true"></li>
        }
        @if (item.separator) {
          <li class="menu-separator"></li>
        }
      }
    </ul>
  `,
})
export class AppMenuComponent implements OnInit {
  private readonly menuService = inject(MenuService);

  readonly model = this.menuService.model;

  ngOnInit() {
    this.menuService.load();
  }
}
