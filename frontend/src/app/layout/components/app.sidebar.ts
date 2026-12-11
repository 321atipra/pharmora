import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NotificationService } from '../../core/service/notification.service';
import { Router, RouterModule } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { AvatarModule } from 'primeng/avatar';
import { InputTextModule } from 'primeng/inputtext';
import { Popover, PopoverModule } from 'primeng/popover';
import { TranslatePipe } from '@ngx-translate/core';
import { AppMenuComponent } from './app.menu';
import { LayoutService } from '../service/layout.service';
import { MenuService } from '../service/menu.service';

/** One page the header search can jump to. */
interface PageHit {
  group: string;
  label: string;
  icon: string;
  link: string;
}

@Component({
  selector: '[app-sidebar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterModule,
    AvatarModule,
    AppMenuComponent,
    TranslatePipe,
    InputTextModule,
    PopoverModule,
  ],
  providers: [TitleCasePipe],
  template: `
    <div
      class="layout-sidebar"
      (mouseenter)="onMouseEnter()"
      (mouseleave)="onMouseLeave()"
    >
      <!-- Logo -->
      <div class="sidebar-header">
        <a [routerLink]="['/']" class="app-logo">
          @if (!layoutService.isSlimPlus()) {
            <img
              src="assets/logo/alter-logo.png"
              alt="Pharmora Logo"
              class="sidebar-logo sidebar-logo-static"
              (error)="onLogoError($event)"
            />
          }
          @if (layoutService.isSlimPlus()) {
            <img
              src="assets/logo/mobile-logo.png"
              alt="Pharmora Logo"
              class="sidebar-logo sidebar-logo-slimplus"
              (error)="onLogoError($event)"
            />
          }
        </a>
        <button
          class="layout-sidebar-anchor p-link z-2"
          type="button"
          (click)="anchor()"
        ></button>
      </div>

      <!-- Navigation Menu -->
      <div #menuContainer class="layout-menu-container">
        <app-menu></app-menu>
      </div>

      <!-- Top-menu layout: page search + notifications bell -->
      @if (layoutService.isHorizontal() && layoutService.isDesktop()) {
        <button
          type="button"
          class="menubar-bell"
          [attr.aria-label]="'app.label.search' | translate"
          [title]="'app.label.search' | translate"
          (click)="openSearch($event, searchPop)"
        >
          <i class="pi pi-search"></i>
        </button>
        <p-popover
          #searchPop
          styleClass="menubar-search-pop"
          (onShow)="focusSearch()"
        >
          <input
            #searchInput
            pInputText
            type="text"
            class="w-full"
            [value]="query()"
            [placeholder]="'app.placeholder.search.page' | translate"
            [attr.aria-label]="'app.placeholder.search.page' | translate"
            (input)="onQuery($event)"
            (keydown.enter)="goFirst(searchPop)"
            (keydown.escape)="searchPop.hide()"
          />
          <ul class="menubar-search-results">
            @for (hit of hits(); track hit.link) {
              <li>
                <button type="button" (click)="goTo(hit.link, searchPop)">
                  <i [class]="hit.icon"></i>
                  <span class="hit-label">{{ hit.label }}</span>
                  <span class="hit-group">{{ hit.group }}</span>
                </button>
              </li>
            } @empty {
              <li class="menubar-search-empty">
                {{ 'app.label.not.found' | translate }}
              </li>
            }
          </ul>
        </p-popover>

        <a
          routerLink="/notifications"
          class="menubar-bell"
          [attr.aria-label]="'app.title.alerts' | translate"
          [title]="'app.title.alerts' | translate"
        >
          <i class="pi pi-bell"></i>
          @if (unreadAlerts() > 0) {
            <span class="menubar-bell-badge">{{ unreadAlerts() }}</span>
          }
        </a>
      }

      <!-- User Footer -->
      @if (!layoutService.isSlimPlus()) {
        <div
          class="sidebar-footer"
          role="button"
          tabindex="0"
          (click)="layoutService.showProfileSidebar()"
          (keydown.enter)="layoutService.showProfileSidebar()"
        >
          <p-avatar
            [label]="getUserInitials()"
            shape="circle"
            size="large"
            class="user-avatar-p"
            [style]="{ 'background-color': '#14b8a6', color: '#ffffff' }"
          >
          </p-avatar>
          <div class="user-info gap-2">
            <span class="user-name">{{ userName }}</span>
            <span class="user-role">{{
              'app.label.administrator' | translate
            }}</span>
          </div>
          <!-- shown in the top-menu layout only (see _sidebar_horizontal.scss) -->
          <i class="pi pi-angle-down user-menu-caret"></i>
        </div>
      }
    </div>
  `,
})
export class AppSidebarComponent {
  @ViewChild('menuContainer') menuContainer!: ElementRef;
  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;
  private timeout: ReturnType<typeof setTimeout> | null = null;

  readonly userName = 'Admin User';

  readonly layoutService = inject(LayoutService);
  private readonly notificationService = inject(NotificationService);
  private readonly menuService = inject(MenuService);
  private readonly router = inject(Router);
  private readonly titleCase = inject(TitleCasePipe);

  /** Header search: every menu page, filtered by what the user types. */
  readonly query = signal('');
  private readonly pages = computed<PageHit[]>(() =>
    this.menuService.model().flatMap((group) =>
      (group.items ?? []).map((item) => ({
        group: this.titleCase.transform(group.label ?? ''),
        label: item.label ?? '',
        icon: item.icon ?? 'pi pi-file',
        link: String(item.routerLink?.[0] ?? '/'),
      })),
    ),
  );
  readonly hits = computed(() => {
    const q = this.query().trim().toLowerCase();
    const all = this.pages();
    if (!q) return all;
    return all.filter(
      (p) =>
        p.label.toLowerCase().includes(q) || p.group.toLowerCase().includes(q),
    );
  });

  /** Unread alerts for the header bell badge. */
  readonly unreadAlerts = computed(() =>
    this.notificationService.unreadCount(),
  );

  openSearch(event: Event, pop: Popover): void {
    this.query.set('');
    pop.toggle(event);
  }

  focusSearch(): void {
    this.searchInput?.nativeElement.focus();
  }

  onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  goFirst(pop: Popover): void {
    const first = this.hits()[0];
    if (first) this.goTo(first.link, pop);
  }

  goTo(link: string, pop: Popover): void {
    pop.hide();
    void this.router.navigateByUrl(link);
  }

  onLogoError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.style.display = 'none';
  }

  getUserInitials(): string {
    const parts = this.userName.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts.at(-1)!.charAt(0)).toUpperCase();
  }

  anchor(): void {
    this.layoutService.layoutState.update((val) => ({
      ...val,
      anchored: !val.anchored,
    }));
  }

  onMouseEnter(): void {
    if (!this.layoutService.layoutState().anchored) {
      if (this.timeout) {
        clearTimeout(this.timeout);
        this.timeout = null;
      }
      this.layoutService.layoutState.update((val) => ({
        ...val,
        sidebarActive: true,
      }));
    }
  }

  onMouseLeave(): void {
    if (!this.layoutService.layoutState().anchored) {
      if (!this.timeout) {
        this.timeout = setTimeout(() => {
          this.layoutService.layoutState.update((val) => ({
            ...val,
            sidebarActive: false,
          }));
          this.timeout = null;
        }, 300);
      }
    }
  }
}
