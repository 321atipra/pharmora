import { CommonTableComponent } from '../common-table/common-table.component';
import { NgClass, NgStyle } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  HostListener,
  Input,
  Output,
  TemplateRef,
  ViewChild,
} from '@angular/core';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { TabsModule } from 'primeng/tabs';
import { PopoverModule } from 'primeng/popover';
import { TableLazyLoadEvent } from 'primeng/table';
import {
  CommonTableConfig,
  StatusTheme,
  TabItem,
} from '@/core/interface/common-table-config';
import { ActionConstant } from '@/core/constrains/action-constant';

@Component({
  selector: 'app-common-tab-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TabsModule,
    CommonTableComponent,
    ButtonModule,
    PopoverModule,
    NgClass,
    NgStyle,
    BadgeModule,
  ],
  templateUrl: './common-tab-view.component.html',
  styleUrl: './common-tab-view.component.scss',
})
export class CommonTabViewComponent {
  @ViewChild('popover') popover!: {
    toggle: (event: Event) => void;
    hide: () => void;
  };

  @Input() data: Record<string, any>[] = [];
  @Input() totalRecords = 0;
  @Input() tableConfig!: CommonTableConfig;
  @Input() activeTabIndex = 0;
  @Input() commentHistory: Record<string, any>[] = [];
  @Input() rowExpansionTemplate: TemplateRef<unknown> | null = null;
  @Input() lazyLoadEvent: Record<string, any> = {
    first: 0,
    rows: 10,
    sortField: null,
    sortOrder: null,
  };
  private _tabList: TabItem[] = [];

  @Input()
  set tabList(value: TabItem[]) {
    this._tabList = value || [];
    if (this._tabList.length) this.setActiveTab(false);
  }
  get tabList(): TabItem[] {
    return this._tabList;
  }

  activeTab: Partial<TabItem> = {};
  isMobile: boolean = window.innerWidth <= 768;

  @Output() actionClick = new EventEmitter<{
    action: string;
    tab: number | Partial<TabItem>;
    row: Record<string, any> | null;
    rows: Record<string, any>[];
    target: unknown;
  }>();
  @Output() lazyLoad = new EventEmitter<TableLazyLoadEvent>();

  private setActiveTab(emit: boolean = true): void {
    this.activeTab =
      this.tabList.find((t: TabItem) => t.value === this.activeTabIndex) ??
      this.tabList[0];
    if (emit) {
      this.actionClick.emit({
        action: ActionConstant.TAB_CHANGE,
        tab: this.activeTabIndex,
        row: null,
        rows: [],
        target: null,
      });
    }
  }

  @HostListener('window:resize', [])
  onResize() {
    this.isMobile = window.innerWidth <= 768;
  }

  onTabChange(event: any, popover: { hide: () => void } | null): void {
    this.activeTabIndex = event;
    this.activeTab =
      this.tabList?.find((t: TabItem) => t.value === this.activeTabIndex) || {};
    this.actionClick.emit({
      action: ActionConstant.TAB_CHANGE,
      tab: this.activeTabIndex,
      row: null,
      rows: [],
      target: null,
    });
    if (popover) popover.hide();
  }

  fetchData(event: TableLazyLoadEvent, tabValue: number | null = null): void {
    if (tabValue !== null && tabValue !== this.activeTabIndex) return;
    this.actionClick.emit({
      action: ActionConstant.LAZY_LOAD,
      tab: this.activeTab,
      row: null,
      rows: [],
      target: event,
    });
  }

  handleAction(event: any): void {
    this.actionClick.emit(event);
  }

  statusThemeMap: Record<string, StatusTheme> = {
    green: {
      default: {
        bg: '#ECFDF5',
        border: '#6EE7B7',
        text: '#065F46',
        iconBg: '#22C55E',
        iconBgLight: '#DCFCE7',
        accent: '#22C55E',
        count: '#16A34A',
      },
      active: { bg: '#D1FAE5', border: '#22C55E' },
    },
    blue: {
      default: {
        bg: '#EFF6FF',
        border: '#93C5FD',
        text: '#1E40AF',
        iconBg: '#3B82F6',
        iconBgLight: '#DBEAFE',
        accent: '#3B82F6',
        count: '#2563EB',
      },
      active: { bg: '#DBEAFE', border: '#3B82F6' },
    },
    orange: {
      default: {
        bg: '#FFF7ED',
        border: '#FDBA74',
        text: '#9A3412',
        iconBg: '#FB923C',
        iconBgLight: '#FFEDD5',
        accent: '#FB923C',
        count: '#EA580C',
      },
      active: { bg: '#FFEDD5', border: '#FB923C' },
    },
    teal: {
      default: {
        bg: '#F0FDFA',
        border: '#5EEAD4',
        text: '#115E59',
        iconBg: '#14B8A6',
        iconBgLight: '#CCFBF1',
        accent: '#14B8A6',
        count: '#0D9488',
      },
      active: { bg: '#CCFBF1', border: '#14B8A6' },
    },
  };

  isPopoverOpen = false;
  openPopover(event: Event) {
    this.isPopoverOpen = true;
    this.popover.toggle(event);
  }
  closePopover() {
    this.isPopoverOpen = false;
    this.popover.hide();
  }

  getTabClasses(_tab: TabItem) {
    return {
      'border-1': true,
      'border-round-xl': true,
      'cursor-pointer': true,
      'transition-all': true,
    };
  }
  getTabStyles(tab: TabItem) {
    const theme = this.statusThemeMap[tab.theme];
    const isActive = tab.value === this.activeTabIndex;
    return {
      background: isActive ? theme.active.bg : theme.default.bg,
      borderColor: isActive ? theme.active.border : theme.default.border,
      color: theme.default.text,
    };
  }
  getIconClasses(_tab: TabItem) {
    return { 'text-white': true };
  }
  getIconStyles(tab: TabItem) {
    return { background: this.statusThemeMap[tab.theme].default.iconBg };
  }
  getCountStyles(tab: TabItem) {
    return { color: this.statusThemeMap[tab.theme].default.count };
  }
}
