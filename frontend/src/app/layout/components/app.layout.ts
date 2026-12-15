import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  Renderer2,
  afterNextRender,
  inject,
} from '@angular/core';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { DataSyncService } from '../../core/service/data-sync.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgClass } from '@angular/common';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs';
import { AppTopbarComponent } from './app.topbar';
import { AppSidebarComponent } from './app.sidebar';
import { AppFooterComponent } from './app.footer';
import { AppProfileSidebarComponent } from './app.profilesidebar';
import { AppBreadcrumbComponent } from './app.breadcrumb';
import { ProfileDialogsComponent } from '../../core/shared/profile-dialogs/profile-dialogs.component';
import { LayoutService } from '../service/layout.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgClass,
    RouterModule,
    AppTopbarComponent,
    AppSidebarComponent,
    AppFooterComponent,
    AppProfileSidebarComponent,
    AppBreadcrumbComponent,
    ProfileDialogsComponent,
    ToastModule,
  ],
  template: `
    <div class="layout-container" [ngClass]="containerClass">
      <div app-sidebar></div>
      <div class="layout-content-wrapper">
        <app-topbar></app-topbar>
        <div class="layout-content" [ngClass]="{ 'mb-7': !isDesktop }">
          <!-- Top-menu layout: "Group › Page" trail above the page content -->
          @if (layoutService.isHorizontal()) {
            <nav app-breadcrumb class="page-trail"></nav>
          }
          <router-outlet></router-outlet>
        </div>
        @if (isDesktop) {
          <div class="layout-footer">
            <app-footer></app-footer>
          </div>
        }
      </div>
      <div app-profilesidebar></div>
      <app-profile-dialogs />
      <!-- app-wide messages, e.g. the API could not be reached at startup -->
      <p-toast key="app" />
      <div class="layout-mask animate-fadein"></div>
    </div>
  `,
})
export class AppLayoutComponent implements OnDestroy {
  menuOutsideClickListener: (() => void) | null = null;
  isDesktop = window.innerWidth > 768;

  public readonly layoutService = inject(LayoutService);
  public readonly renderer = inject(Renderer2);
  public readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly sync = inject(DataSyncService);
  private readonly messages = inject(MessageService);

  constructor() {
    // the startup data load runs before this layout exists, so its error is
    // kept and shown once the layout's toast host is on screen
    afterNextRender(() => {
      const error = this.sync.loadError();
      if (error) {
        this.messages.add({
          key: 'app',
          severity: 'error',
          summary: 'Could not load data',
          detail: error,
          sticky: true,
        });
      }
    });
    this.layoutService.overlayOpen$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.menuOutsideClickListener ??= this.renderer.listen(
        'document',
        'click',
        (event: MouseEvent) => {
          if (this.isOutsideClicked(event)) this.hideMenu();
        },
      );
      if (this.layoutService.layoutState().staticMenuMobileActive) {
        this.blockBodyScroll();
      }
    });

    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.hideMenu();
        window.scrollTo({ top: 0, behavior: 'instant' });
      });
  }

  @HostListener('window:resize')
  onResize() {
    this.isDesktop = window.innerWidth > 768;
    this.cdr.markForCheck();
  }

  isOutsideClicked(event: MouseEvent) {
    const sidebar = document.querySelector('.layout-sidebar');
    const topbarBtn = document.querySelector('.topbar-menubutton');
    const target = event.target as Node | null;
    return !(
      sidebar?.isSameNode(target) ||
      sidebar?.contains(target) ||
      topbarBtn?.isSameNode(target) ||
      topbarBtn?.contains(target)
    );
  }

  hideMenu() {
    this.layoutService.layoutState.update((prev) => ({
      ...prev,
      overlayMenuActive: false,
      staticMenuMobileActive: false,
      menuHoverActive: false,
    }));
    this.layoutService.reset();
    if (this.menuOutsideClickListener) {
      this.menuOutsideClickListener();
      this.menuOutsideClickListener = null;
    }
    this.unblockBodyScroll();
  }

  blockBodyScroll(): void {
    document.body.classList.add('blocked-scroll');
  }

  unblockBodyScroll(): void {
    document.body.classList.remove('blocked-scroll');
  }

  get containerClass() {
    const config = this.layoutService.layoutConfig();
    const state = this.layoutService.layoutState();
    return {
      'layout-light': !config.darkTheme,
      'layout-dark': config.darkTheme,
      'layout-colorscheme-menu': config.menuTheme === 'colorScheme',
      'layout-primarycolor-menu': config.menuTheme === 'primaryColor',
      'layout-transparent-menu': config.menuTheme === 'transparent',
      'layout-static': config.menuMode === 'static',
      'layout-overlay': config.menuMode === 'overlay',
      'layout-slim': config.menuMode === 'slim',
      'layout-slim-plus': config.menuMode === 'slim-plus',
      'layout-horizontal': config.menuMode === 'horizontal',
      'layout-reveal': config.menuMode === 'reveal',
      'layout-drawer': config.menuMode === 'drawer',
      'layout-static-inactive':
        state.staticMenuDesktopInactive && config.menuMode === 'static',
      'layout-overlay-active': state.overlayMenuActive,
      'layout-mobile-active': state.staticMenuMobileActive,
      'layout-sidebar-active': state.sidebarActive,
      'layout-sidebar-anchored': state.anchored,
    };
  }

  ngOnDestroy() {
    if (this.menuOutsideClickListener) this.menuOutsideClickListener();
  }
}
