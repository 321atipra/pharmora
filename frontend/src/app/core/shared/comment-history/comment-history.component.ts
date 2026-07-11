import { NgClass, DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  ViewChild,
} from '@angular/core';
import { OverlayPanelModule } from 'primeng/overlaypanel';
import { PopoverModule } from 'primeng/popover';
import { CommentItem } from '@/core/interface/comment-item.interface';
@Component({
  selector: 'app-comment-history',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgClass, DatePipe, OverlayPanelModule, PopoverModule],
  templateUrl: './comment-history.component.html',
  styleUrl: './comment-history.component.scss',
})
export class CommentHistoryComponent {
  @Input() comments: CommentItem[] = [];

  @Output() notificationClick = new EventEmitter<CommentItem>();
  @Output() markAllClicked = new EventEmitter<CommentItem[]>();

  @ViewChild('commentHistoryOverlay') overlay?: {
    toggle: (event: Event) => void;
  };
  show(event: Event) {
    if (this.overlay) {
      this.overlay.toggle(event);
    }
  }

  onNotificationRowClick(notification: CommentItem) {
    this.notificationClick.emit(notification);
    notification.isUnread = false;
  }

  get hasUnreadComments(): boolean {
    return this.comments?.some((c) => c?.isUnread) ?? false;
  }

  markAllAsRead(event?: Event): void {
    event?.stopPropagation();
    if (!this.comments?.length) return;
    this.markAllClicked.emit(this.comments);
  }

  isCommentOverlayOpen = false;

  onPopoverShow() {
    this.isCommentOverlayOpen = true;
  }

  onPopoverHide() {
    this.isCommentOverlayOpen = false;
  }
}
