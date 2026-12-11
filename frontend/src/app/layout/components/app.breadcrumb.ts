import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  effect,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterModule,
} from '@angular/router';
import { filter } from 'rxjs/operators';
import { LayoutService } from '../service/layout.service';
import { MenuService } from '../service/menu.service';

interface Breadcrumb {
  label: string;
  url?: string;
  /** Root menu group index — clicking the crumb opens that group's dropdown. */
  groupIndex?: number;
}

@Component({
  selector: '[app-breadcrumb]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule],
  template: `
    <nav class="layout-breadcrumb">
      <ol>
        @for (item of breadcrumbs; track item.label; let last = $last) {
          <li [class.breadcrumb-current]="last">
            @if (item.groupIndex !== undefined) {
              <button
                type="button"
                class="breadcrumb-group"
                (click)="openGroup(item.groupIndex, $event)"
              >
                {{ item.label }}
              </button>
            } @else {
              {{ item.label }}
            }
          </li>
          @if (!last) {
            <li class="layout-breadcrumb-chevron">{{ separator }}</li>
          }
        }
      </ol>
    </nav>
  `,
})
export class AppBreadcrumbComponent implements OnInit {
  breadcrumbs: Breadcrumb[] = [];
  separator = '/';

  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly layoutService = inject(LayoutService);
  private readonly menuService = inject(MenuService);

  constructor() {
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.build());

    // Rebuild once the menu has loaded and when the layout mode changes.
    effect(() => {
      this.menuService.model();
      this.layoutService.isHorizontal();
      this.build();
    });
  }

  // setTimeout defers build to next tick — needed because AppLayoutComponent is lazy-loaded
  // and the full child route tree is not yet in the snapshot during ngOnInit
  ngOnInit() {
    this.menuService.load();
    setTimeout(() => this.build());
  }

  /** Open a top-menu group's dropdown from its crumb. */
  openGroup(index: number, event: Event): void {
    // Keep this click from reaching the layout's outside-click handler,
    // which would close the dropdown as soon as it opens.
    event.stopPropagation();
    this.layoutService.layoutState.update((s) => ({
      ...s,
      menuHoverActive: true,
    }));
    this.layoutService.onMenuStateChange({
      key: String(index),
      routeEvent: true,
    });
    this.layoutService.onOverlaySubmenuOpen();
  }

  private build() {
    const menuCrumbs = this.layoutService.isHorizontal()
      ? this.buildFromMenu()
      : null;
    if (menuCrumbs) {
      this.breadcrumbs = menuCrumbs;
      this.separator = '›';
    } else {
      const crumbs: Breadcrumb[] = [];
      this.addBreadcrumb(this.router.routerState.snapshot.root, [], crumbs);
      this.breadcrumbs = crumbs;
      this.separator = '/';
    }
    this.cdr.markForCheck();
  }

  /**
   * Top-menu trail using the menu's own names: Group › Item [› Sub-page].
   * Returns null when the page is not in the menu (e.g. the dashboard).
   */
  private buildFromMenu(): Breadcrumb[] | null {
    const path = this.router.url.split(/[?#]/)[0];
    const match = this.menuService.findActive(path);
    if (!match) return null;

    const group = this.menuService.model()[match.groupIndex];
    const crumbs: Breadcrumb[] = [
      { label: this.titleCase(group.label ?? ''), groupIndex: match.groupIndex },
      { label: match.label, url: match.link },
    ];

    // Deeper page (create / edit / detail): add its own route label.
    if (path !== match.link) {
      const leaf = this.deepestLabel(this.router.routerState.snapshot.root);
      if (leaf && leaf !== match.label) crumbs.push({ label: leaf });
    }
    return crumbs;
  }

  private deepestLabel(route: ActivatedRouteSnapshot): string | undefined {
    let label: string | undefined;
    let node: ActivatedRouteSnapshot | null = route;
    while (node) {
      label = node.data['breadcrumb'] ?? label;
      node = node.firstChild;
    }
    return label;
  }

  /** "MASTER & STAFF" → "Master & Staff". */
  private titleCase(text: string): string {
    return text
      .toLowerCase()
      .replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  }

  private addBreadcrumb(
    route: ActivatedRouteSnapshot,
    parentUrl: string[],
    crumbs: Breadcrumb[],
  ) {
    const routeUrl = parentUrl.concat(route.url.map((s) => s.path));
    const label = route.data['breadcrumb'];
    const parentLabel = route.parent?.data?.['breadcrumb'];
    if (label && label !== parentLabel) {
      crumbs.push({ label, url: '/' + routeUrl.join('/') });
    }
    if (route.firstChild) {
      this.addBreadcrumb(route.firstChild, routeUrl, crumbs);
    }
  }
}
