import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  ElementRef,
  HostBinding,
  inject,
  Input,
  OnInit,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  IsActiveMatchOptions,
  NavigationEnd,
  Router,
  RouterModule,
} from '@angular/router';
import {
  animate,
  AnimationEvent,
  state,
  style,
  transition,
  trigger,
} from '@angular/animations';
import { filter } from 'rxjs/operators';
import { NgClass, TitleCasePipe } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { RippleModule } from 'primeng/ripple';
import { LayoutService } from '../service/layout.service';
import type { MenuItem } from '../../core/interface/menu.interface';

@Component({
  selector: '[app-menuitem]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, TitleCasePipe, RouterModule, RippleModule, TooltipModule],
  template: `
    <ng-container>
      @if (root && item.visible !== false) {
        <div class="layout-menuitem-root-text">{{ item.label }}</div>
      }

      <!-- Horizontal (desktop) menu: clickable group name that opens the dropdown -->
      @if (
        root &&
        item.items &&
        isHorizontal() &&
        isDesktop &&
        item.visible !== false
      ) {
        <a
          (click)="itemClick($event)"
          (keydown.enter)="itemClick($event)"
          (mouseenter)="onMouseEnter()"
          tabindex="0"
          pRipple
          [attr.aria-expanded]="active"
          aria-haspopup="true"
        >
          <i [ngClass]="item.icon" class="layout-menuitem-icon"></i>
          <span class="layout-menuitem-text">{{
            item.label | titlecase
          }}</span>
          <i class="pi pi-fw pi-angle-down layout-submenu-toggler"></i>
        </a>
      }

      @if (item.routerLink && !item.items && item.visible !== false) {
        <a
          (click)="itemClick($event)"
          (mouseenter)="onMouseEnter()"
          [ngClass]="item.class"
          [routerLink]="item.routerLink"
          routerLinkActive="active-route"
          [routerLinkActiveOptions]="
            item.routerLinkActiveOptions || {
              paths: 'subset',
              queryParams: 'ignored',
              matrixParams: 'ignored',
              fragment: 'ignored',
            }
          "
          tabindex="0"
          pRipple
          [pTooltip]="item.label"
          [tooltipDisabled]="!(isSlim() && root)"
        >
          <i [ngClass]="item.icon" class="layout-menuitem-icon"></i>
          <span class="layout-menuitem-text">{{ item.label }}</span>
        </a>
      }

      @if (item.items && item.visible !== false) {
        <ul
          #submenu
          [@children]="submenuAnimation"
          (@children.done)="onSubmenuAnimated($event)"
        >
          @for (child of item.items; track child; let i = $index) {
            <li
              app-menuitem
              [item]="child"
              [index]="i"
              [parentKey]="key"
              [class]="child['badgeClass']"
            ></li>
          }
        </ul>
      }
    </ng-container>
  `,
  animations: [
    trigger('children', [
      state('collapsed', style({ height: '0' })),
      state('expanded', style({ height: '*' })),
      state('hidden', style({ display: 'none' })),
      state('visible', style({ display: 'block' })),
      transition(
        'collapsed <=> expanded',
        animate('400ms cubic-bezier(0.86, 0, 0.07, 1)'),
      ),
    ]),
  ],
})
export class AppMenuitemComponent implements OnInit {
  @Input() item!: MenuItem;
  @Input() index!: number;
  @Input() @HostBinding('class.layout-root-menuitem') root!: boolean;
  @Input() parentKey!: string;
  @ViewChild('submenu') submenu!: ElementRef;

  @HostBinding('class.active-menuitem') get activeClass() {
    return this.active;
  }

  /** Root group that contains the current page (top-menu "you are here"). */
  @HostBinding('class.active-group') groupActive = false;

  active = false;
  key = '';

  isSlim = computed(() => this.layoutService.isSlim());
  isSlimPlus = computed(() => this.layoutService.isSlimPlus());
  isHorizontal = computed(() => this.layoutService.isHorizontal());

  get isDesktop() {
    return this.layoutService.isDesktop();
  }

  public readonly layoutService = inject(LayoutService);
  public readonly router = inject(Router);
  private readonly cdr = inject(ChangeDetectorRef);

  constructor() {
    this.layoutService.menuSource$
      .pipe(takeUntilDestroyed())
      .subscribe((value) => {
        Promise.resolve(null).then(() => {
          if (value.routeEvent) {
            this.active =
              value.key === this.key || value.key.startsWith(this.key + '-');
          } else if (
            value.key !== this.key &&
            !value.key.startsWith(this.key + '-')
          ) {
            this.active = false;
          }
          this.cdr.markForCheck();
        });
      });

    this.layoutService.resetSource$.pipe(takeUntilDestroyed()).subscribe(() => {
      this.active = false;
      this.cdr.markForCheck();
    });

    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        if (this.isSlimPlus() || this.isSlim() || this.isHorizontal()) {
          this.active = false;
        } else if (this.item.routerLink) {
          this.updateActiveStateFromRoute();
        }
        this.updateGroupActive();
        this.cdr.markForCheck();
      });
  }

  /** Mark a root group when one of its links matches the current URL. */
  private updateGroupActive(): void {
    if (!this.root || !this.item.items) return;
    this.groupActive = this.item.items.some(
      (child) =>
        !!child.routerLink &&
        this.router.isActive(this.router.createUrlTree(child.routerLink), {
          paths: 'subset',
          queryParams: 'ignored',
          matrixParams: 'ignored',
          fragment: 'ignored',
        }),
    );
  }

  ngOnInit() {
    this.key = this.parentKey
      ? this.parentKey + '-' + this.index
      : String(this.index);
    if (
      !(this.isSlimPlus() || this.isSlim() || this.isHorizontal()) &&
      this.item.routerLink
    ) {
      this.updateActiveStateFromRoute();
    }
    this.updateGroupActive();
  }

  updateActiveStateFromRoute() {
    if (!this.item.routerLink) return;
    // Honour a per-item match option (e.g. the root '/' link uses exact
    // matching) so the custom active-state stays in sync with routerLinkActive.
    const activeRoute = this.router.isActive(
      this.router.createUrlTree(this.item.routerLink),
      this.resolveMatchOptions(),
    );
    if (activeRoute)
      this.layoutService.onMenuStateChange({ key: this.key, routeEvent: true });
  }

  /** Resolve the item's match option to a full `IsActiveMatchOptions` object. */
  private resolveMatchOptions(): IsActiveMatchOptions {
    const opts = this.item.routerLinkActiveOptions;
    if (opts && 'exact' in opts) {
      return opts.exact
        ? {
            paths: 'exact',
            queryParams: 'exact',
            matrixParams: 'exact',
            fragment: 'exact',
          }
        : {
            paths: 'subset',
            queryParams: 'subset',
            matrixParams: 'ignored',
            fragment: 'ignored',
          };
    }
    return (
      opts ?? {
        paths: 'subset',
        queryParams: 'ignored',
        matrixParams: 'ignored',
        fragment: 'ignored',
      }
    );
  }

  onSubmenuAnimated(event: AnimationEvent) {
    if (
      event.toState === 'visible' &&
      this.isDesktop &&
      (this.isHorizontal() || this.isSlim() || this.isSlimPlus())
    ) {
      const el = event.element as HTMLUListElement;
      el.style.top = '';
      el.style.left = '';
    }
  }

  get submenuAnimation() {
    if (
      this.layoutService.isDesktop() &&
      (this.isHorizontal() || this.isSlim() || this.isSlimPlus())
    )
      return this.active ? 'visible' : 'hidden';
    if (this.root) return 'expanded';
    return this.active ? 'expanded' : 'collapsed';
  }

  itemClick(event: Event) {
    if (this.item.disabled) {
      event.preventDefault();
      return;
    }
    if (
      (this.root && this.isSlim()) ||
      this.isHorizontal() ||
      this.isSlimPlus()
    ) {
      this.layoutService.layoutState.update((val) => ({
        ...val,
        menuHoverActive: !val.menuHoverActive,
      }));
    }
    if (this.item.command)
      this.item.command({ originalEvent: event, item: this.item });
    if (this.item.items) {
      this.active = !this.active;
      if (
        this.root &&
        this.active &&
        (this.isSlim() || this.isHorizontal() || this.isSlimPlus())
      )
        this.layoutService.onOverlaySubmenuOpen();
    } else {
      if (this.layoutService.isMobile())
        this.layoutService.layoutState.update((val) => ({
          ...val,
          staticMenuMobileActive: false,
        }));
      if (this.isSlim() || this.isHorizontal() || this.isSlimPlus()) {
        this.layoutService.reset();
        this.layoutService.layoutState.update((val) => ({
          ...val,
          menuHoverActive: false,
        }));
      }
    }
    this.layoutService.onMenuStateChange({ key: this.key });
  }

  onMouseEnter() {
    if (
      this.root &&
      (this.isSlim() || this.isHorizontal() || this.isSlimPlus()) &&
      this.layoutService.isDesktop()
    ) {
      if (this.layoutService.layoutState().menuHoverActive) {
        this.active = true;
        this.layoutService.onMenuStateChange({ key: this.key });
      }
    }
  }
}
