export interface StatCard {
  variant: string;
  icon: string;
  labelKey: string;
  value: string;
}

export interface RecentSale {
  invoice: string;
  customer: string;
  medicine: string;
  amount: number;
  date: string;
  status: string;
}

export interface NearExpiryItem {
  medicine: string;
  batch: string;
  expiry: string;
  quantity: number;
  status: string;
  /** Precomputed `dd-MMM-yyyy` display value for config-mode tables. */
  expiryDisplay?: string | null;
}
