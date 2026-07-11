export enum Status {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  RE_ASSIGNED = 'RE-ASSIGNED',
}

export enum StaffStatusEnum {
  ACTIVE = 'Active',
  INACTIVE = 'Disabled',
  EXIT = 'Exit',
}
export enum ExpenseLimitTypeEnum {
  WORKER = 'WORKER',
  DPR = 'DPR',
}

export enum ExportTypeEnum {
  PDF = 'PDF',
  EXCEL = 'EXCEL',
  CSV = 'CSV',
}

export enum DPRTabEnum {
  WORKER = 'worker',
  BLOCKED = 'blocked',
  EXPIRED = 'expired',
}

export enum ApprovalStatusEnum {
  NONE = 'NONE',
  PENDING = 'Pending Admin Approval',
  APPROVED = 'Approved',
  REJECTED = 'Rejected',
}

export enum ImageType {
  MEDICO_WORKER = 'MEDICO_WORKER',
  CASH_WORKER = 'CASH_WORKER',
  SUBLET_WORKER = 'SUBLET_WORKER',
  CONTRACT_WORKER = 'CONTRACT_WORKER',
  EXPENSE = 'EXPENSE',

  INSTALLATION_COMPLETION = 'INSTALLATION_COMPLETION',
  PRE_STRESSING = 'PRE_STRESSING',
  STRESSING = 'STRESSING',
  CABLE_CUTTING = 'CABLE_CUTTING',
  OTHERS = 'OTHERS',
}

/* ---------------------------------- */
/* IMAGE TYPE LABEL CONFIG (SAME AS YOUR OBJECT) */
/* ---------------------------------- */
export const IMAGE_TYPE_CONFIG: Record<string, { label: string }> = {
  [ImageType.MEDICO_WORKER]: { label: 'MEDICO Worker Attendance' },
  [ImageType.CASH_WORKER]: { label: 'Cash Worker Attendance' },
  [ImageType.SUBLET_WORKER]: { label: 'Sublet Worker Attendance' },
  [ImageType.CONTRACT_WORKER]: { label: 'Contract Worker Attendance' },
  [ImageType.EXPENSE]: { label: 'Other Images' },
};

export enum WorkCompletionType {
  INSTALLATION_COMPLETION = 'Installation',
  PRE_STRESSING = 'Pre-Stressing',
  STRESSING = 'Stressing',
  CABLE_CUTTING = 'Cable Cutting',
  OTHERS = 'Others',
}

export enum ProjectStatus {
  UNDER_CONSTRUCTION = 'UNDER_CONSTRUCTION',
  COMPLETED = 'COMPLETED',
  CONTRACTED = 'CONTRACTED',
}

/* ---------------------------------- */
/* WORK COMPLETION CONFIG */
/* (same as your component object) */
/* ---------------------------------- */
export const WORK_COMPLETIONS = [
  {
    label: 'Installation Completion',
    type: WorkCompletionType.INSTALLATION_COMPLETION,
    imageUpload: true,
    completed: false,
    files: [] as { documentId: string }[],
    verifyField: 'installationVerify',
  },

  {
    label: 'Pre-Stressing Completion',
    type: WorkCompletionType.PRE_STRESSING,
    imageUpload: true,
    completed: false,
    files: [] as { documentId: string }[],
    verifyField: 'preStressingVerify',
  },
  {
    label: 'Stressing Completion',
    type: WorkCompletionType.STRESSING,
    imageUpload: true,
    completed: false,
    files: [] as { documentId: string }[],
    verifyField: 'stressingVerify',
  },
  {
    label: 'Cable Cutting Completion',
    type: WorkCompletionType.CABLE_CUTTING,
    imageUpload: true,
    completed: false,
    files: [] as { documentId: string }[],
    verifyField: 'cableCuttingVerify',
  },
  {
    label: 'Others',
    type: WorkCompletionType.OTHERS,
    imageUpload: true,
    completed: false,
    files: [] as { documentId: string }[],
    verifyField: 'othersVerify',
  },
];

export enum WorkerStatus {
  CONTINUE = 'Continue',
  LEAVE_SICK = 'Leave Sick',
  LEAVE_MISBEHAVE = 'Leave Misbehave',
  LEAVE_CASUAL = 'Leave Casual',
  CHECK_OUT = 'Check Out',
}

/* ---------------------------------- */
/* WORKER STATUS DROPDOWN OPTIONS */
/* ---------------------------------- */
export const WORKER_STATUS_OPTIONS = [
  { label: 'Continue', value: WorkerStatus.CONTINUE },
  { label: 'Leave Sick', value: WorkerStatus.LEAVE_SICK },
  { label: 'Leave Misbehave', value: WorkerStatus.LEAVE_MISBEHAVE },
  { label: 'Leave Casual', value: WorkerStatus.LEAVE_CASUAL },
  { label: 'Check Out', value: WorkerStatus.CHECK_OUT },
];
