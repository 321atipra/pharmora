import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnInit,
  OnDestroy,
  inject,
} from '@angular/core';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterModule,
} from '@angular/router';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';

interface Breadcrumb {
  label: string;
  url?: string;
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
          <li>{{ item.label }}</li>
          @if (!last) {
            <li class="layout-breadcrumb-chevron">/</li>
          }
        }
      </ol>
    </nav>
  `,
})
export class AppBreadcrumb implements OnInit, OnDestroy {
  breadcrumbs: Breadcrumb[] = [];
  private readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sub: Subscription;

  constructor() {
    this.sub = this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      .subscribe(() => this.build());
  }

  // setTimeout defers build to next tick — needed because AppLayout is lazy-loaded
  // and the full child route tree is not yet in the snapshot during ngOnInit
  ngOnInit() {
    setTimeout(() => this.build());
  }

  private build() {
    const crumbs: Breadcrumb[] = [];
    this.addBreadcrumb(this.router.routerState.snapshot.root, [], crumbs);
    this.breadcrumbs = crumbs;
    this.cdr.markForCheck();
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

  ngOnDestroy() {
    this.sub.unsubscribe();
  }
}
