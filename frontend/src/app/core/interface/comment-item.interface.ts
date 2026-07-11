/** One entry in the shared comment/activity history overlay. */
export interface CommentItem {
  user: string;
  date: string | Date;
  text: string;
  isUnread?: boolean;
}
