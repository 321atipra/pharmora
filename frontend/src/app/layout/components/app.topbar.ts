import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  inject,
} from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { AvatarModule } from 'primeng/avatar';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { DynamicDialogModule } from 'primeng/dynamicdialog';
import { DatePipe, NgClass } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LayoutService } from '../service/layout.service';
import { AppBreadcrumbComponent } from './app.breadcrumb';
import { AppDialogService } from '../../core/service/app-dialog.service';
import { AuthService } from '../../core/service/auth.service';
import { CURRENT_USER, userInitials } from '../../core/constrains/current-user.constant';
import { ProfileDialogService } from '../../core/service/profile-dialog.service';
import { ConfirmDialogComponent } from '@/core/shared/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-topbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterModule,
    AvatarModule,
    DrawerModule,
    ButtonModule,
    DynamicDialogModule,
    DatePipe,
    NgClass,
    TranslatePipe,
    AppBreadcrumbComponent,
  ],
  styles: [
    `
      .bg-color {
        background: linear-gradient(
          135deg,
          var(--app-primary) 0%,
          var(--app-primary-dark) 100%
        );
        box-shadow: 0 4px 14px rgba(13, 148, 136, 0.25);
      }
      .bg-color .topbar-menubutton i {
        color: #fff !important;
      }
      .topbar-logo-badge {
        height: 44px !important;
        width: auto !important;
        object-fit: contain;
        cursor: pointer;
      }
    `,
  ],
  template: `
    <div
      class="layout-topbar topbar-fixed"
      [ngClass]="{ 'bg-color mb-0': mobile }"
    >
      <div class="topbar-start">
        <button
          type="button"
          class="topbar-menubutton p-link p-trigger"
          (click)="onMenuButtonClick()"
          aria-label="Toggle menu"
        >
          <i class="pi pi-bars"></i>
        </button>

        @if (!mobile) {
          <nav app-breadcrumb class="topbar-breadcrumb"></nav>
        }
      </div>

      <div class="topbar-end">
        <ul class="topbar-menu">
          <li class="topbar-profile">
            <!-- Top-menu layout: logo and user live in the menu bar instead -->
            @if (!(layoutService.isHorizontal() && !mobile)) {
              <img
                src="assets/logo/app-logo.png"
                alt="Pharmora Logo"
                class="topbar-logo-badge mr-3"
                (click)="onLogoClick()"
                (keydown.enter)="onLogoClick()"
                (keydown.space)="onLogoClick()"
                tabindex="0"
              />
            }
          </li>
        </ul>
      </div>
    </div>

    <!-- Mobile-only profile drawer -->
    <p-drawer
      [header]="'app.title.settings' | translate"
      [(visible)]="drawerVisible"
      position="right"
      [style]="{ width: '320px' }"
    >
      <div class="flex flex-column h-full">
        <div
          class="flex align-items-center gap-3 p-4 surface-50 border-bottom-1 surface-border"
        >
          <p-avatar
            [label]="getUserInitials()"
            shape="circle"
            size="large"
            class="bg-primary text-primary-contrast shadow-2"
          >
          </p-avatar>
          <div class="flex flex-column">
            <span class="font-semibold text-900">{{ userName }}</span>
            <span class="text-sm text-600">{{
              'app.label.administrator' | translate
            }}</span>
          </div>
        </div>

        <div class="p-3 flex flex-column gap-3 text-sm">
          <div class="flex align-items-start gap-3">
            <i class="fa-solid fa-envelope text-red-500 mt-1"></i>
            <div class="flex flex-column">
              <span class="text-500 text-xs">{{
                'app.label.email' | translate
              }}</span>
              <span class="font-medium text-900">{{ email }}</span>
            </div>
          </div>
          <div class="flex align-items-start gap-3">
            <i class="fa-solid fa-phone text-primary mt-1"></i>
            <div class="flex flex-column">
              <span class="text-500 text-xs">{{
                'app.label.phone' | translate
              }}</span>
              <span class="font-medium text-900">{{ phone }}</span>
            </div>
          </div>
          <div class="flex align-items-start gap-3">
            <i class="fa-solid fa-clock text-teal-500 mt-1"></i>
            <div class="flex flex-column">
              <span class="text-500 text-xs">{{
                'app.label.last.login' | translate
              }}</span>
              <span class="font-medium text-900">{{
                lastLogin | date: 'dd MMM yyyy, hh:mm a'
              }}</span>
            </div>
          </div>
          <div class="flex align-items-start gap-3">
            <i class="fa-solid fa-id-badge text-orange-500 mt-1"></i>
            <div class="flex flex-column">
              <span class="text-500 text-xs">{{
                'app.title.user.id' | translate
              }}</span>
              <span class="font-medium text-900">{{ userId }}</span>
            </div>
          </div>
        </div>

        <div class="border-top-1 surface-border"></div>

        <div class="p-2 flex flex-column gap-1">
          <div
            class="flex align-items-center gap-3 p-3 border-round-lg cursor-pointer hover:surface-100 transition-colors"
            (click)="viewStore()"
            (keydown.enter)="viewStore()"
            tabindex="0"
            role="button"
          >
            <i class="fa-solid fa-store text-primary"></i>
            <span class="font-medium text-900">{{
              'app.label.store.information' | translate
            }}</span>
          </div>
          <div
            class="flex align-items-center gap-3 p-3 border-round-lg cursor-pointer hover:surface-100 transition-colors"
            role="button"
            tabindex="0"
            (click)="changePassword()"
            (keydown.enter)="changePassword()"
          >
            <i class="fa-solid fa-key text-indigo-500"></i>
            <span class="font-medium text-900">{{
              'app.label.change.password' | translate
            }}</span>
          </div>
        </div>

        <div class="mt-auto border-top-1 surface-border"></div>

        <div class="p-2">
          <div
            class="flex align-items-center gap-3 p-3 border-round-lg cursor-pointer hover:surface-100 transition-colors"
            role="button"
            tabindex="0"
            (click)="confirmLogout()"
            (keydown.enter)="confirmLogout()"
          >
            <i class="fa-solid fa-right-from-bracket text-red-500"></i>
            <span class="font-medium text-red-500">{{
              'app.label.logout' | translate
            }}</span>
          </div>
        </div>
      </div>
    </p-drawer>
  `,
})
export class AppTopbarComponent {
  drawerVisible = false;
  mobile = false;

  readonly userName = CURRENT_USER.name;
  readonly email = CURRENT_USER.email;
  readonly phone = CURRENT_USER.phone;
  readonly userId = CURRENT_USER.code;
  readonly lastLogin = new Date();

  private readonly translate = inject(TranslateService);
  private readonly auth = inject(AuthService);
  public readonly layoutService = inject(LayoutService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly profileDialogs = inject(ProfileDialogService);

  constructor() {
    this.mobile = this.layoutService.isMobile();
  }

  getUserInitials(): string {
    return userInitials(this.userName);
  }

  onLogoClick(): void {
    if (this.mobile) {
      this.drawerVisible = true;
    } else {
      this.layoutService.showProfileSidebar();
    }
  }

  onMenuButtonClick(): void {
    this.layoutService.onMenuToggle();
  }
  viewStore() {
    this.drawerVisible = false;
    this.profileDialogs.openStore();
  }
  changePassword() {
    this.drawerVisible = false;
    this.profileDialogs.openPassword();
  }

  confirmLogout() {
    this.drawerVisible = false;
    this.appDialogService.open(
      ConfirmDialogComponent,
      {
        styleClass: 'confirm-dialog danger',
        data: {
          header: this.translate.instant('app.label.confirmation'),
          image: 'assets/images/logout.svg',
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

  @HostListener('window:resize')
  onResize(): void {
    this.mobile = this.layoutService.isMobile();
    this.cdr.markForCheck();
  }
}
