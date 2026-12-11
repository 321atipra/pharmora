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
import { AvatarModule } from 'primeng/avatar';
import { Popover, PopoverModule } from 'primeng/popover';
import { DialogModule } from 'primeng/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { AppDialogService } from '../../core/service/app-dialog.service';
import { AuthService } from '../../core/service/auth.service';
import { ConfirmDialogComponent } from '../../core/shared/confirm-dialog/confirm-dialog.component';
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
    PopoverModule,
    DialogModule,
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
          (click)="openUserMenu($event)"
          (keydown.enter)="openUserMenu($event)"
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

    <!-- User menu (top-menu layout): name, role and account actions -->
    <p-popover #userMenu styleClass="user-menu-pop" appendTo="body">
      <div class="user-menu-head">
        <span class="user-menu-avatar">{{ getUserInitials() }}</span>
        <div>
          <div class="user-menu-name">{{ userName }}</div>
          <div class="user-menu-role">
            {{ 'app.label.administrator' | translate }}
          </div>
        </div>
      </div>

      <ul class="user-menu-list">
        <li>
          <button type="button" (click)="openProfile()">
            <i class="pi pi-user"></i>
            {{ 'app.label.my.profile' | translate }}
          </button>
        </li>
        <li>
          <button type="button" (click)="changePassword()">
            <i class="pi pi-lock"></i>
            {{ 'app.label.change.password' | translate }}
          </button>
        </li>
      </ul>


      <ul class="user-menu-list">
        <li>
          <button type="button" class="is-logout" (click)="confirmLogout()">
            <i class="pi pi-sign-out"></i>
            {{ 'app.label.logout' | translate }}
          </button>
        </li>
      </ul>
    </p-popover>

    <!-- My Profile pop-up -->
    <p-dialog
      [visible]="profileOpen()"
      (visibleChange)="profileOpen.set($event)"
      [modal]="true"
      [draggable]="false"
      [resizable]="false"
      [dismissableMask]="true"
      styleClass="profile-dialog"
      appendTo="body"
    >
      <ng-template #header>
        <div class="profile-dialog__head">
          <i class="pi pi-user"></i>
          {{ 'app.label.my.profile' | translate }}
        </div>
      </ng-template>
      <div class="profile-card">
        <span class="profile-avatar">{{ getUserInitials() }}</span>
        <div class="profile-name">{{ userName }}</div>
        <div class="profile-role">{{ 'app.label.administrator' | translate }}</div>
      </div>
      <dl class="profile-details">
        <dt>{{ 'app.label.user.code' | translate }}</dt>
        <dd>{{ userId }}</dd>
        <dt>{{ 'app.label.email' | translate }}</dt>
        <dd>{{ userEmail }}</dd>
        <dt>{{ 'app.label.role' | translate }}</dt>
        <dd>{{ 'app.label.administrator' | translate }}</dd>
      </dl>
    </p-dialog>
  `,
})
export class AppSidebarComponent {
  @ViewChild('menuContainer') menuContainer!: ElementRef;
  @ViewChild('userMenu') userMenu!: Popover;
  private timeout: ReturnType<typeof setTimeout> | null = null;

  readonly userName = 'Admin User';
  readonly userId = 'PHR-001';
  readonly userEmail = 'admin@pharmora.in';


  readonly profileOpen = signal(false);

  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly appDialogService = inject(AppDialogService);
  private readonly auth = inject(AuthService);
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

  /** Top-menu layout: pop-up menu; other layouts keep the profile drawer. */
  openUserMenu(event: Event): void {
    if (this.layoutService.isHorizontal() && this.layoutService.isDesktop()) {
      this.userMenu.toggle(event);
    } else {
      this.layoutService.showProfileSidebar();
    }
  }

  openProfile(): void {
    this.userMenu.hide();
    this.profileOpen.set(true);
  }

  changePassword(): void {
    this.userMenu.hide();
    void this.router.navigate(['/auth/change-password']);
  }

  confirmLogout(): void {
    this.userMenu.hide();
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          headerIcon: 'fa-solid fa-right-from-bracket',
          message: this.translate.instant('app.title.logout.confirm'),
          submitButton: this.translate.instant('app.label.yes.sign.out'),
          submitIcon: 'fa-solid fa-arrow-right-from-bracket',
          cancelButton: this.translate.instant('app.label.cancel'),
          cancelIcon: 'fa-solid fa-times',
        },
      },
      () => {
        this.auth.logout();
        void this.router.navigate(['/auth/login']);
      },
    );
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
