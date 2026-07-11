export enum StatusConstant {
  // DPR Planning Statuses
  DRAFT = 'Draft',
  PENDING_APPROVAL = 'Pending Approval',
  APPROVED = 'Approved',
  REJECTED = 'Rejected',
  PENDING_ENGINEER_APPROVAL = 'Pending Engg. Approval',
  REJECTED_BY_ENGINEER = 'Rejected By Engg.',
  RE_ASSIGNED = 'Re-assigned',

  //Activity Statuses
  CABLE_CUTTING = 'Cable Cutting',
  INSTALLATION = 'Installation',
  PRE_STRESSING = 'Pre-stressing',
  STRESSING = 'Stressing',
  SITE_VISIT = 'Site Visit',

  //Manage Requisition
  OPEN = 'Open',
  CLOSED = 'Closed',
  UNDER_REVIEW = 'Under Review',

  ON_HOLD = 'On-hold',

  //Job Application
  SELECTED = 'Selected',
  NOT_SELECTED = 'Not Selected',

  CHECKED_OUT = 'Checked Out',
  IN_PROGRESS = 'In Progress',
  SAVED = 'Saved',

  ACTIVE = 'Active',
  INACTIVE = 'Inactive',
  INACTIVE_ = 'In-active',
  UNRECHABLE = 'Un-reachable',

  COMPLETED = 'Completed',
  PARTIALLY_COMPLETED = 'Partially Completed',
  ASSIGN_TO_OTHER = 'Assign to Other',
  NO_Work = 'No Work',

  //Expense LImits
  WITH_IN_LIMIT = 'Within Limit',
  EXCEEDED = 'Exceeded',

  PENDING = 'Pending',
  UPCOMING = 'Upcoming',

  INQUIRY = 'Inquiry',
  PRELIM = 'Prelim',
  UNDER_CONSTRUCTION = 'Under Construction',
  READY_FOR_QUOTATION = 'Ready for quotation',

  //Hr dashboard exit process
  EXIT_INITIATED = 'Initiated',
  EXIT_ASSETS = 'Assets',
  EXIT_HOD_ACK = 'HOD Ack',

  NOT_ALLOTTED = 'Not Allotted',
  CONTRACTED = 'Contracted',
  ALLOTTED = 'Allotted',

  READY_TO_SEND = 'Ready To Send',
  DESIGN_IN_PROGRESS = 'Design In Progress',
}
