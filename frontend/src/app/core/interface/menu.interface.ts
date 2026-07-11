import type { IsActiveMatchOptions } from '@angular/router';

export interface MenuItem {
  label?: string;
  icon?: string;
  separator?: boolean;
  visible?: boolean;
  disabled?: boolean;
  class?: string;
  badgeClass?: string;
  routerLink?: string[];
  routerLinkActiveOptions?: IsActiveMatchOptions | { exact: boolean };
  command?: (event: { originalEvent: Event; item: MenuItem }) => void;
  items?: MenuItem[];
}

export interface MenuJsonSubItem {
  subMenuName: string;
  subMenuPosition: number;
  icon: string;
  routerLink: string;
}

export interface MenuJsonItem {
  menuName: string;
  menuPosition: number;
  icon: string;
  subMenuResponse?: MenuJsonSubItem[];
}
