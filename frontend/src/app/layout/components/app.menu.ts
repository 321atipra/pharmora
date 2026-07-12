import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  inject,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { AppMenuitemComponent } from './app.menuitem';
import type {
  MenuItem,
  MenuJsonItem,
} from '../../core/interface/menu.interface';

@Component({
  selector: 'app-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AppMenuitemComponent, RouterModule],
  template: `
    <ul class="layout-menu">
      @for (item of model; track item; let i = $index) {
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
  model: MenuItem[] = [];

  private readonly cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    fetch('assets/menu/menu.json')
      .then((r) => r.json())
      .then((menus: MenuJsonItem[]) => {
        this.model = menus
          .toSorted((a, b) => a.menuPosition - b.menuPosition)
          .map((menu) => ({
            label: menu.menuName,
            icon: menu.icon,
            items: (menu.subMenuResponse ?? [])
              .toSorted((a, b) => a.subMenuPosition - b.subMenuPosition)
              .map((sub) => ({
                label: sub.subMenuName,
                icon: sub.icon,
                routerLink: [sub.routerLink],
              })),
          }));
        this.cdr.markForCheck();
      });
  }
}
