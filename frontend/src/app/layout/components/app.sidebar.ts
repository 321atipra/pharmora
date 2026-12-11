import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  computed,
  inject,
} from '@angular/core';
import { NotificationService } from '../../core/service/notification.service';
import { RouterModule } from '@angular/router';
import { AvatarModule } from 'primeng/avatar';
import { TranslatePipe } from '@ngx-translate/core';
import { AppMenuComponent } from './app.menu';
import { LayoutService } from '../service/layout.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: '[app-sidebar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterModule,
    AvatarModule,
    AppMenuComponent,
    TranslatePipe,
  ],
  template: `
    <div
      class="layout-sidebar"
      (mouseenter)="onMouseEnter()"
      (mouseleave)="onMouseLeave()"
    >
      <!-- Logo -->
      <div class="sidebar-header">
        <a [routerLink]="['/']" class="app-logo">
          @if (layoutService.isHorizontal() && layoutService.isDesktop()) {
            <!-- Top-menu header: white icon with the app name beside it -->
            <img
              src="assets/logo/logo.png"
              alt=""
              class="menubar-logo-icon"
              (error)="onLogoError($event)"
            />
            <span class="menubar-logo-name">{{ appName }}</span>
          } @else if (!layoutService.isSlimPlus()) {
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

      <!-- Top-menu layout: notifications bell -->
      @if (layoutService.isHorizontal() && layoutService.isDesktop()) {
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
  private timeout: ReturnType<typeof setTimeout> | null = null;

  readonly userName = 'Admin User';
  readonly appName = environment.appName;

  readonly layoutService = inject(LayoutService);
  private readonly notificationService = inject(NotificationService);

  /** Unread alerts for the header bell badge. */
  readonly unreadAlerts = computed(() =>
    this.notificationService.unreadCount(),
  );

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
