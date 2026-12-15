import { LowerCasePipe, NgClass } from '@angular/common';
import {
  allottedStatusColorMap,
  getStatusColorClass,
} from '@/core/shared/utils/status-color.util';
import {
  CombinedColumn,
  CombinedColumnField,
  TableCellConfig,
  TableViewMode,
} from '@/core/interface/common-table-config';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BadgeModule } from 'primeng/badge';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { TranslatePipe } from '@ngx-translate/core';
import { CommentHistoryComponent } from '../comment-history/comment-history.component';

@Component({
  selector: 'app-table-cell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TooltipModule,
    BadgeModule,
    CheckboxModule,
    NgClass,
    LowerCasePipe,
    FormsModule,
    TagModule,
    OverlayPanelModule,
    CommentHistoryComponent,
    TranslatePipe,
  ],
  templateUrl: './table-cell.component.html',
  styleUrl: './table-cell.component.scss',
})
export class TableCellComponent<T = any> {
  @Input() row!: Record<string, any>;
  @Input() col!: string;
  @Input() config!: TableCellConfig;
  @Input() isMobile!: TableViewMode;

  @Output() actionClick = new EventEmitter<{
    action: string;
    row: Record<string, any>;
    rows: Record<string, any>[];
    target: unknown;
  }>();

  get buttonColumnLink(): string[] {
    return this.config?.buttonColumnLink || [];
  }
  get notifyColumns(): string[] {
    return this.config?.notifyColumns || [];
  }
  get tagColumns(): string[] {
    return this.config?.tagColumns || [];
  }
  get checkboxColumns(): string[] {
    return this.config?.checkboxColumns || [];
  }

  isClickable(): boolean {
    return this.buttonColumnLink.includes(this.col) && !!this.row?.[this.col];
  }
  isValueIcon(): boolean {
    return !!this.config?.valueIcons?.includes(this.col);
  }
  isStatusColumn(): boolean {
    return (
      !!this.config?.initialSortField?.includes(this.col) &&
      this.isMobile == 'DESKTOP'
    );
  }

  getCombinedColumn(): CombinedColumnField[] | null {
    if (this.isMobile !== 'DESKTOP') return null;
    return (
      this.config?.combinedColumns?.find((c: CombinedColumn) => c[this.col])?.[
        this.col
      ] || null
    );
  }

  formatValue(col: string, value: unknown): string {
    if (value === null || value === undefined) return '-';
    if (this.config.formattedColumns?.currency?.includes(col))
      return new Intl.NumberFormat('en-IN').format(value as number);
    return value as string;
  }

  getInitials(value: string): string {
    if (!value) return '';
    return value
      .split(' ')
      .map((v) => v[0]?.toUpperCase())
      .join('');
  }

  allottedStatusColorMap = allottedStatusColorMap;

  onNotifyClick(row: Record<string, any>, col: string, event: Event) {
    event.stopPropagation();
    event.preventDefault();
    this.actionClick.emit({
      action: `NOTIFY_CLICKED-${col}`,
      row,
      rows: [],
      target: event,
    });
    setTimeout(() => {
      if (this.commentHistoryOverlay) this.commentHistoryOverlay.show(event);
    }, 100);
  }

  getStatusSeverityClass(status: string): string {
    return getStatusColorClass(status, this.col);
  }
  onLinkClick(row: Record<string, any>, col: string, event: Event) {
    this.triggerAction(`LINK_CLICKED-${col}`, row, event);
  }
  triggerAction(action: string, row: Record<string, any>, target: unknown) {
    this.actionClick.emit({ action, row, rows: [], target });
  }
  isNotifyColumn(col: string, row: Record<string, any>): boolean {
    return this.notifyColumns.includes(col) && !!row?.['notify'];
  }
  isCheckboxColumn(): boolean {
    return this.checkboxColumns.includes(this.col);
  }

  onCheckboxChange(event: { originalEvent?: Event }): void {
    event?.originalEvent?.stopPropagation?.();
    this.actionClick.emit({
      action: `CHECKBOX_CHANGED-${this.col}`,
      row: this.row,
      rows: [],
      target: event,
    });
  }

  getNotifyReasons(row: Record<string, any>, col: string): string {
    if (Array.isArray(row['notifyReasons']) && row['notifyReasons'].length)
      return row['notifyReasons'].join('\n');
    const reasons: string[] = [];
    if (row['activityValue'] === 'Pre-stressing')
      reasons.push('Quantity Change');
    if (row['activityValue'] === 'Stressing')
      reasons.push('Required More Field Staff');
    if (row['activityValue'] === 'Installation')
      reasons.push('Required More workers');
    if (row['activityValue'] === 'Site Visit')
      reasons.push('Worker Count Change');
    if (row['activityValue'] === 'Cable Cutting')
      reasons.push('Project is on hold');
    if (row['activityValue'] === 'No Work')
      reasons.push('Movement of the Field Staff from Mumbai to Vadodara Zone');
    if (reasons.length) return reasons.join('\n');
    if (row['notify']) return 'Notification triggered, but no details';
    return 'No specific reasons';
  }

  @ViewChild('commentHistoryOverlay') commentHistoryOverlay?: {
    show: (event: Event) => void;
    toggle: (event: Event) => void;
  };
  currentCommentHistoryActivity: any = null;

  @Input() commentHistory: Record<string, any>[] = [];

  showCommentHistory(event: Event, activity: Record<string, any>) {
    let title = '';
    if (activity?.['title']) {
      title = activity['title'];
    } else if (this.col && activity?.[this.col]) {
      title = activity[this.col];
    }
    this.currentCommentHistoryActivity = { ...activity, title };
    if (this.commentHistoryOverlay) this.commentHistoryOverlay.toggle(event);
  }

  getCommentsForActivity() {
    return this.row?.['commentHistory'] ?? [];
  }

  onNotificationRowClick(notification: Record<string, any>) {
    this.actionClick.emit({
      action: 'NOTIFICATION_ROW_CLICKED',
      row: notification,
      rows: [],
      target: null,
    });
    notification['isUnread'] = false;
  }

  onMarkAllRead(comments: Record<string, any>[]) {
    this.actionClick.emit({
      action: 'MARK_ALL_READ',
      row: this.row,
      rows: comments,
      target: null,
    });
  }
}
