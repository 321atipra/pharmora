import { Injectable, effect, signal, computed } from '@angular/core';
import { Subject } from 'rxjs';

export interface LayoutConfig {
  ripple: boolean;
  preset?: string;
  primary?: string;
  surface?: string | null;
  darkTheme?: boolean;
  menuMode?: string;
  menuTheme?: string;
}

interface LayoutState {
  staticMenuDesktopInactive?: boolean;
  overlayMenuActive?: boolean;
  configSidebarVisible: boolean;
  staticMenuMobileActive?: boolean;
  menuHoverActive?: boolean;
  profileSidebarVisible: boolean;
  sidebarActive: boolean;
  anchored: boolean;
  overlaySubmenuActive: boolean;
  activeMenuItem: unknown;
}

interface MenuChangeEvent {
  key: string;
  routeEvent?: boolean;
}

@Injectable({ providedIn: 'root' })
export class LayoutService {
  _config: LayoutConfig = {
    ripple: false,
    preset: 'Aura',
    primary: 'blue',
    darkTheme: false,
    menuMode: 'horizontal',
    menuTheme: 'colorScheme',
  };

  _state: LayoutState = {
    staticMenuDesktopInactive: false,
    overlayMenuActive: false,
    sidebarActive: false,
    anchored: false,
    overlaySubmenuActive: false,
    profileSidebarVisible: false,
    configSidebarVisible: false,
    staticMenuMobileActive: false,
    menuHoverActive: false,
    activeMenuItem: null,
  };

  layoutConfig = signal<LayoutConfig>(this._config);
  layoutState = signal<LayoutState>(this._state);

  private readonly configUpdate = new Subject<LayoutConfig>();
  private readonly overlayOpen = new Subject<null>();
  private readonly menuSource = new Subject<MenuChangeEvent>();
  private readonly resetSource = new Subject<boolean>();

  menuSource$ = this.menuSource.asObservable();
  resetSource$ = this.resetSource.asObservable();
  configUpdate$ = this.configUpdate.asObservable();
  overlayOpen$ = this.overlayOpen.asObservable();

  isSlim = computed(() => this.layoutConfig().menuMode === 'slim');
  isSlimPlus = computed(() => this.layoutConfig().menuMode === 'slim-plus');
  isHorizontal = computed(() => this.layoutConfig().menuMode === 'horizontal');
  isOverlay = computed(() => this.layoutConfig().menuMode === 'overlay');
  isDarkTheme = computed(() => this.layoutConfig().darkTheme);

  transitionComplete = signal<boolean>(false);

  constructor() {
    effect(() => {
      const config = this.layoutConfig();
      if (config) this.onConfigUpdate();
    });
  }

  onMenuToggle() {
    if (this.isOverlay()) {
      this.layoutState.update((prev) => ({
        ...prev,
        overlayMenuActive: !prev.overlayMenuActive,
      }));
      if (this.layoutState().overlayMenuActive) this.overlayOpen.next(null);
    }
    if (this.isDesktop()) {
      this.layoutState.update((prev) => ({
        ...prev,
        staticMenuDesktopInactive: !prev.staticMenuDesktopInactive,
      }));
    } else {
      this.layoutState.update((prev) => ({
        ...prev,
        staticMenuMobileActive: !prev.staticMenuMobileActive,
      }));
      if (this.layoutState().staticMenuMobileActive)
        this.overlayOpen.next(null);
    }
  }

  onConfigUpdate() {
    this._config = { ...this.layoutConfig() };
    this.configUpdate.next(this.layoutConfig());
  }

  onMenuStateChange(event: MenuChangeEvent) {
    this.menuSource.next(event);
  }

  reset() {
    this.resetSource.next(true);
  }

  onOverlaySubmenuOpen() {
    this.overlayOpen.next(null);
  }

  isDesktop() {
    return window.innerWidth > 991;
  }
  isMobile() {
    return !this.isDesktop();
  }

  showProfileSidebar() {
    this.layoutState.update((s) => ({ ...s, profileSidebarVisible: true }));
  }
}
