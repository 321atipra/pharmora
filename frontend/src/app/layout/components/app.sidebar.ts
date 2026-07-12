import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  inject,
} from '@angular/core';
import { RouterModule } from '@angular/router';
import { AvatarModule } from 'primeng/avatar';
import { TranslatePipe } from '@ngx-translate/core';
import { AppMenuComponent } from './app.menu';
import { LayoutService } from '../service/layout.service';

@Component({
  selector: '[app-sidebar]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, AvatarModule, AppMenuComponent, TranslatePipe],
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
              alt="Medico Logo"
              class="sidebar-logo sidebar-logo-static"
              (error)="onLogoError($event)"
            />
          }
          @if (layoutService.isSlimPlus()) {
            <img
              src="assets/logo/mobile-logo.png"
              alt="Medico Logo"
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

      <!-- User Footer -->
      @if (!layoutService.isSlimPlus()) {
        <div class="sidebar-footer">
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
        </div>
      }
    </div>
  `,
})
export class AppSidebarComponent {
  @ViewChild('menuContainer') menuContainer!: ElementRef;
  private timeout: ReturnType<typeof setTimeout> | null = null;

  readonly userName = 'Admin User';

  readonly layoutService = inject(LayoutService);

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
