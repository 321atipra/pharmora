import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { DrawerModule } from 'primeng/drawer';
import { RadioButtonModule } from 'primeng/radiobutton';
import { FormsModule } from '@angular/forms';
import { DynamicDialogModule } from 'primeng/dynamicdialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LayoutService } from '../service/layout.service';
import { AppDialogService } from '../../core/service/app-dialog.service';
import { ConfirmDialogComponent } from '../../core/shared/confirm-dialog/confirm-dialog.component';
import { AuthService } from '../../core/service/auth.service';
import { ProfileDialogService } from '../../core/service/profile-dialog.service';

@Component({
  selector: '[app-profilesidebar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DrawerModule,
    RadioButtonModule,
    FormsModule,
    DynamicDialogModule,
    TranslatePipe,
  ],
  template: `
    <p-drawer
      [visible]="visible()"
      (onHide)="onDrawerHide()"
      position="right"
      [transitionOptions]="'.3s cubic-bezier(0, 0, 0.2, 1)'"
      styleClass="layout-profile-sidebar w-full sm:w-25rem"
      [header]="'app.title.profile.settings' | translate"
    >
      <div class="flex flex-column mx-auto">
        <span class="mb-2 font-semibold">{{
          'app.label.welcome' | translate
        }}</span>
        <span class="text-500 font-medium mb-6">{{ userName }}</span>

        <ul class="list-none m-0 p-0">
          <!-- Pages that are not in the main menu -->
          @for (link of QUICK_LINKS; track link.route) {
            <li>
              <a
                (click)="goTo(link.route)"
                (keydown.enter)="goTo(link.route)"
                tabindex="0"
                class="cursor-pointer flex mb-4 p-4 align-items-center border-1 surface-border border-round hover:surface-100 transition-colors transition-duration-150"
              >
                <span><i [class]="link.icon + ' text-xl text-primary'"></i></span>
                <div class="ml-4">
                  <span class="font-semibold">{{ link.label | translate }}</span>
                </div>
              </a>
            </li>
          }
          <li>
            <a
              (click)="viewProfile()"
              class="cursor-pointer flex mb-4 p-4 align-items-center border-1 surface-border border-round hover:surface-100 transition-colors transition-duration-150"
            >
              <span><i class="pi pi-user text-xl text-primary"></i></span>
              <div class="ml-4">
                <span class="font-semibold">{{
                  'app.label.my.profile' | translate
                }}</span>
              </div>
            </a>
          </li>
          <li>
            <a
              (click)="viewStore()"
              class="cursor-pointer flex mb-4 p-4 align-items-center border-1 surface-border border-round hover:surface-100 transition-colors transition-duration-150"
            >
              <span><i class="pi pi-shop text-xl text-primary"></i></span>
              <div class="ml-4">
                <span class="font-semibold">{{
                  'app.label.store.information' | translate
                }}</span>
              </div>
            </a>
          </li>
          <li>
            <a
              (click)="changePassword()"
              class="cursor-pointer flex mb-4 p-4 align-items-center border-1 surface-border border-round hover:surface-100 transition-colors transition-duration-150"
            >
              <span><i class="pi pi-lock text-xl text-primary"></i></span>
              <div class="ml-4">
                <span class="font-semibold">{{
                  'app.label.change.password' | translate
                }}</span>
              </div>
            </a>
          </li>
          <li>
            <a
              (click)="confirmLogout()"
              class="cursor-pointer flex mb-4 p-4 align-items-center border-1 surface-border border-round hover:surface-100 transition-colors transition-duration-150"
            >
              <span
                ><i
                  class="pi pi-sign-out text-xl"
                  style="color: var(--p-red-500, #ef4444);"
                ></i
              ></span>
              <div class="ml-4">
                <span
                  class="font-semibold"
                  style="color: var(--p-red-500, #ef4444);"
                  >{{ 'app.label.sign.out' | translate }}</span
                >
              </div>
            </a>
          </li>
        </ul>
      </div>

      <div class="flex flex-column mt-6 mx-auto">
        <div class="flex flex-column gap-2 mb-4">
          <span class="text-lg font-semibold">{{
            'app.title.menu.type' | translate
          }}</span>
          <div class="flex flex-column gap-3 mt-2">
            <div class="flex align-items-center gap-2">
              <p-radiobutton
                name="menuMode"
                value="static"
                [(ngModel)]="menuMode"
                inputId="ms-static"
              ></p-radiobutton>
              <label for="ms-static" class="cursor-pointer">{{
                'app.label.static' | translate
              }}</label>
            </div>
            <div class="flex align-items-center gap-2">
              <p-radiobutton
                name="menuMode"
                value="slim-plus"
                [(ngModel)]="menuMode"
                inputId="ms-slim-plus"
              ></p-radiobutton>
              <label for="ms-slim-plus" class="cursor-pointer">{{
                'app.label.slim.plus' | translate
              }}</label>
            </div>
            <div class="flex align-items-center gap-2">
              <p-radiobutton
                name="menuMode"
                value="horizontal"
                [(ngModel)]="menuMode"
                inputId="ms-horizontal"
              ></p-radiobutton>
              <label for="ms-horizontal" class="cursor-pointer">{{
                'app.label.horizontal' | translate
              }}</label>
            </div>
          </div>
        </div>
      </div>
    </p-drawer>
  `,
})
export class AppProfileSidebarComponent {
  readonly userName = 'Admin User';

  private readonly translate = inject(TranslateService);
  private readonly auth = inject(AuthService);
  public readonly layoutService = inject(LayoutService);
  private readonly router = inject(Router);
  private readonly appDialogService = inject(AppDialogService);
  private readonly profileDialogs = inject(ProfileDialogService);

  visible = computed(
    () => this.layoutService.layoutState().profileSidebarVisible,
  );

  get menuMode(): string {
    return this.layoutService.layoutConfig().menuMode ?? 'static';
  }
  set menuMode(mode: string) {
    this.layoutService.layoutConfig.update((s) => ({ ...s, menuMode: mode }));
    if (mode === 'static') {
      this.layoutService.layoutState.update((s) => ({
        ...s,
        staticMenuDesktopInactive: false,
      }));
    }
  }

  onDrawerHide() {
    this.layoutService.layoutState.update((s) => ({
      ...s,
      profileSidebarVisible: false,
    }));
  }
  /** Pages removed from the main menu, kept reachable from here. */
  readonly QUICK_LINKS = [
    { route: '/notifications', label: 'app.title.alerts', icon: 'pi pi-bell' },
    { route: '/report', label: 'app.title.report', icon: 'pi pi-chart-bar' },
    { route: '/settings', label: 'app.title.settings', icon: 'pi pi-cog' },
    { route: '/audit', label: 'app.title.audit', icon: 'pi pi-history' },
  ];

  goTo(route: string): void {
    this.onDrawerHide();
    void this.router.navigate([route]);
  }

  viewProfile() {
    this.onDrawerHide();
    this.profileDialogs.openUser();
  }
  viewStore() {
    this.onDrawerHide();
    this.profileDialogs.openStore();
  }
  changePassword() {
    this.onDrawerHide();
    this.router.navigate(['/auth/change-password']);
  }

  confirmLogout() {
    this.onDrawerHide();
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
        this.router.navigate(['/auth/login']);
      },
    );
  }
}
