export interface ConfirmDialogData {
  header: string;
  message: string;
  headerIcon?: string;
  submitButton?: string;
  submitIcon?: string;
  submitButtonClass?: string;
  cancelButton?: string;
  cancelIcon?: string;
  onConfirm?: (payload?: unknown) => void;
}
