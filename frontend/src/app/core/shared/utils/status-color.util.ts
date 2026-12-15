import { Status } from '@/core/constrains/status.enum';
import { StatusConstant } from '@/core/constrains/table-status-constant.enum';

export const allottedStatusColorMap: { [key: string]: string } = {
  // --- customer types ---
  REGISTERED: 'bg-teal-100 text-teal-800',
  WALK_IN: 'bg-blue-100 text-blue-800',
  CREDIT: 'bg-purple-100 text-purple-800',
  // --- stock levels ---
  IN_STOCK: 'bg-green-100 text-green-800',
  LOW_STOCK: 'bg-orange-100 text-orange-800',
  OUT_OF_STOCK: 'bg-red-100 text-red-800',
  // --- batch states ---
  NEAR_EXPIRY: 'bg-orange-100 text-orange-800',
  EXPIRED: 'bg-red-100 text-red-800',
  BLOCKED: 'bg-gray-200 text-gray-800',
  WRITTEN_OFF: 'bg-gray-200 text-gray-800',
  // --- gray ---
  DRAFT: 'bg-gray-100 text-gray-800',
  NEW: 'bg-gray-100 text-gray-800',
  NOT_ALLOTTED: 'bg-orange-200 text-orange-700',
  // --- orange ---
  PENDING_APPROVAL: 'bg-orange-100 text-orange-800',
  'PENDING APPROVAL': 'bg-orange-100 text-orange-800',
  CHECKED_OUT: 'bg-orange-100 text-orange-800',
  PARTIALLY_COMPLETED: 'bg-orange-100 text-orange-800',
  STRESSING: 'bg-orange-100 text-orange-800',
  'ON HOLD': 'bg-orange-100 text-orange-800',
  ON_HOLD: 'bg-orange-100 text-orange-800',
  READY_FOR_QUOTATION: 'bg-orange-100 text-orange-800',
  UPCOMING: 'bg-orange-100 text-orange-800',
  UNDER_REVIEW: 'bg-orange-100 text-orange-800',
  EXIT_ASSETS: 'bg-orange-100 text-orange-700',
  // --- yellow ---
  ASSIGN_TO_OTHER: 'bg-yellow-100 text-yellow-800',
  PRE_STRESSING: 'bg-yellow-100 text-yellow-800',
  PENDING: 'bg-yellow-100 text-yellow-800',
  RE_ASSIGNED: 'bg-yellow-100 text-yellow-800',
  UNDER_CONSTRUCTION: 'bg-yellow-100 text-yellow-800',
  // --- blue ---
  PENDING_ENGINEER_APPROVAL: 'bg-blue-100 text-blue-800',
  'IN PROGRESS': 'bg-blue-100 text-blue-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  INSTALLATION: 'bg-blue-100 text-blue-800',
  SAVED: 'bg-blue-100 text-blue-800',
  OPEN: 'bg-blue-100 text-blue-800',
  WITH_IN_LIMIT: 'bg-blue-100 text-blue-800',
  EXIT_INITIATED: 'bg-blue-100 text-blue-700',
  ALLOTTED: 'bg-blue-50 text-blue-700',
  SENT_TO_INQUIRY: 'bg-blue-200 text-blue-900',
  DESIGN_IN_PROGRESS: 'bg-blue-100 text-blue-800',
  READY_TO_SEND: 'bg-cyan-100 text-cyan-800',
  // --- green ---
  APPROVED: 'bg-green-100 text-green-800',
  ACTIVE: 'bg-green-100 text-green-800',
  SELECTED: 'bg-green-100 text-green-800',
  COMPLETED: 'bg-green-100 text-green-800',
  CABLE_CUTTING: 'bg-green-100 text-green-800',
  CLOSED: 'bg-green-100 text-green-800',
  PRELIM: 'bg-green-100 text-green-800',
  CONTRACTED: 'bg-green-200 text-green-800',
  DESIGN_ASSIGNED: 'bg-green-100 text-green-900',
  // --- red ---
  REJECTED: 'bg-red-100 text-red-800',
  INACTIVE: 'bg-red-100 text-red-800',
  SITE_VISIT: 'bg-red-100 text-red-800',
  UNRECHABLE: 'bg-red-100 text-red-800',
  NOT_SELECTED: 'bg-red-100 text-red-800',
  NO_WORK: 'bg-red-100 text-red-800',
  EXCEEDED: 'bg-red-100 text-red-800',
  REJECTED_BY_ENGINEER: 'bg-red-100 text-red-800',
  NTU: 'bg-red-200 text-red-900',
  SEND_BACK: 'bg-red-100 text-red-800',
  // --- purple ---
  EXIT_HOD_ACK: 'bg-purple-100 text-purple-700',
  PRIORITIZED: 'bg-purple-100 text-purple-800',
  ADDITIONAL_OPTIONS: 'bg-purple-100 text-purple-800',
  DESIGN_PRIORITIZED: 'bg-purple-200 text-purple-900',
  // --- others ---
  DESIGN_QUERY: 'bg-pink-100 text-pink-800',
  PROCEED_TO_DESIGN: 'bg-cyan-100 text-cyan-800',
  ASSIGNED_TO_DESIGN_ENGG: 'bg-indigo-100 text-indigo-800',
  MODIFY_DESIGN: 'bg-indigo-200 text-indigo-900',
  DESIGN_ENGG_TODO: 'bg-teal-100 text-teal-800',
  DESIGN_RE_ASSIGNED: 'bg-yellow-200 text-yellow-900',
  REVISED_DESIGNER: 'bg-orange-200 text-orange-900',
};

/**
 * Returns a Tailwind CSS class string for the given status.
 * Pass `col` when the column is 'allottedstatus' or 'status' to use the map-based lookup.
 */
export function getStatusColorClass(status: string, col?: string): string {
  if (col === 'allottedstatus' || col === 'status') {
    return (
      allottedStatusColorMap[status?.toUpperCase?.().replace(/[ -]+/g, '_')] ||
      'bg-gray-100 text-gray-800'
    );
  }

  switch (status) {
    case StatusConstant.DRAFT:
      return 'bg-gray-100 text-gray-800';

    case StatusConstant.PENDING_APPROVAL:
    case Status.PENDING:
    case StatusConstant.CHECKED_OUT:
    case StatusConstant.PARTIALLY_COMPLETED:
    case StatusConstant.STRESSING:
    case StatusConstant.ON_HOLD:
    case StatusConstant.READY_FOR_QUOTATION:
    case StatusConstant.UPCOMING:
    case StatusConstant.UNDER_REVIEW:
      return 'bg-orange-100 text-orange-800';

    case StatusConstant.ASSIGN_TO_OTHER:
    case StatusConstant.PRE_STRESSING:
    case StatusConstant.PENDING:
      return 'bg-yellow-100 text-yellow-800';

    case StatusConstant.PENDING_ENGINEER_APPROVAL:
    case StatusConstant.IN_PROGRESS:
    case StatusConstant.INSTALLATION:
    case StatusConstant.SAVED:
    case StatusConstant.OPEN:
    case StatusConstant.WITH_IN_LIMIT:
    case StatusConstant.DESIGN_IN_PROGRESS:
    case Status.APPROVED:
      return 'bg-blue-100 text-blue-800';

    case StatusConstant.READY_TO_SEND:
      return 'bg-cyan-100 text-cyan-800';

    case StatusConstant.APPROVED:
    case StatusConstant.ACTIVE:
    case StatusConstant.SELECTED:
    case StatusConstant.COMPLETED:
    case StatusConstant.CABLE_CUTTING:
    case StatusConstant.CLOSED:
    case StatusConstant.PRELIM:
    case StatusConstant.CONTRACTED:
      return 'bg-green-100 text-green-800';

    case StatusConstant.REJECTED:
    case StatusConstant.INACTIVE:
    case StatusConstant.INACTIVE_:
    case StatusConstant.SITE_VISIT:
    case StatusConstant.UNRECHABLE:
    case StatusConstant.NOT_SELECTED:
    case StatusConstant.NO_Work:
    case StatusConstant.EXCEEDED:
    case Status.REJECTED:
    case StatusConstant.RE_ASSIGNED:
    case StatusConstant.REJECTED_BY_ENGINEER:
    case StatusConstant.ON_HOLD:
      return 'bg-red-100 text-red-800';

    case StatusConstant.EXIT_INITIATED:
      return 'bg-blue-100 text-blue-700';

    case StatusConstant.EXIT_ASSETS:
    case StatusConstant.NOT_ALLOTTED:
      return 'bg-orange-100 text-orange-700';

    case StatusConstant.EXIT_HOD_ACK:
    case StatusConstant.UNDER_CONSTRUCTION:
      return 'bg-purple-100 text-purple-700';

    default:
      return 'bg-gray-100 text-gray-800';
  }
}
