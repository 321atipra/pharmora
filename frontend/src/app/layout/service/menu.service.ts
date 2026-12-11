import { Injectable, signal } from '@angular/core';
import type {
  MenuItem,
  MenuJsonItem,
} from '../../core/interface/menu.interface';

/**
 * Loads assets/menu/menu.json once and shares the sorted menu model, so the
 * menu bar and the breadcrumb trail read the same names and order.
 */
@Injectable({ providedIn: 'root' })
export class MenuService {
  /** Root groups in display order; index = the root menu item's key. */
  readonly model = signal<MenuItem[]>([]);

  private loaded = false;

  load(): void {
    if (this.loaded) return;
    this.loaded = true;
    void fetch('assets/menu/menu.json')
      .then((r) => r.json())
      .then((menus: MenuJsonItem[]) => this.model.set(this.toModel(menus)));
  }

  /**
   * The menu page that owns `path`: the longest child link that equals it
   * or is a parent of it (so /inventory/adjustment beats /inventory).
   * Null when the page is not in the menu.
   */
  findActive(path: string): { groupIndex: number; link: string; label: string } | null {
    let best: { groupIndex: number; link: string; label: string } | null = null;
    this.model().forEach((group, groupIndex) => {
      for (const child of group.items ?? []) {
        const link = child.routerLink?.[0];
        if (!link || link === '/') continue;
        const matches = path === link || path.startsWith(link + '/');
        if (matches && (!best || link.length > best.link.length)) {
          best = { groupIndex, link, label: child.label ?? '' };
        }
      }
    });
    return best;
  }

  private toModel(menus: MenuJsonItem[]): MenuItem[] {
    return menus
      .toSorted((a, b) => a.menuPosition - b.menuPosition)
      .map((menu) => ({
        label: menu.menuName,
        icon: menu.icon,
        items: (menu.subMenuResponse ?? [])
          .toSorted((a, b) => a.subMenuPosition - b.subMenuPosition)
          .map((sub) => ({
            label: sub.subMenuName,
            icon: sub.icon,
            routerLink: [sub.routerLink],
            // The root link ('/') is a subset of every route, so with the
            // default 'subset' matching it would stay highlighted on every
            // page. Match it exactly so it only lights up on the dashboard.
            routerLinkActiveOptions:
              sub.routerLink === '/'
                ? {
                    paths: 'exact' as const,
                    queryParams: 'ignored' as const,
                    matrixParams: 'ignored' as const,
                    fragment: 'ignored' as const,
                  }
                : undefined,
          })),
      }));
  }
}
