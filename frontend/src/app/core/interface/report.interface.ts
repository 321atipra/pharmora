export type ReportCategory =
  'Sales' | 'Purchase' | 'Inventory' | 'GST' | 'Financial';

export type ReportFormat = 'PDF' | 'Excel' | 'CSV';

export interface Report {
  id: number;
  name: string;
  category: ReportCategory;
  description: string;
  /** ISO date of the last time this report was generated. */
  lastGenerated: string;
  format: ReportFormat;
}

export interface GenerateReportRequest {
  reportType: string;
  dateFrom: string;
  dateTo: string;
  format: ReportFormat;
}
