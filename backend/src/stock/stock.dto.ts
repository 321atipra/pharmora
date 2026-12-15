import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { DATE_RULE } from '../common/rules';
import type { BatchStatus } from './stock-ledger';

const DATE_MSG = { message: 'Date must be yyyy-MM-dd.' };

export class ReasonDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  reason!: string;
}

export class PurchaseReturnDto extends ReasonDto {
  @ApiProperty({ description: 'Packs sent back.' })
  @IsInt()
  @IsPositive()
  qty!: number;

  @ApiPropertyOptional({ description: 'Defaults to today.' })
  @IsOptional()
  @Matches(DATE_RULE, DATE_MSG)
  date?: string;
}

export class StockAdjustmentDto extends ReasonDto {
  @ApiProperty()
  @IsInt()
  batchId!: number;

  @ApiProperty({ description: 'Packs actually on the shelf after counting.' })
  @IsInt()
  @Min(0)
  countedQty!: number;
}

/** Stock already on the shelf when the store starts using Pharmora. */
export class OpeningStockDto {
  @ApiProperty()
  @IsInt()
  medicineId!: number;

  @ApiProperty()
  @IsInt()
  packUnitId!: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  batchNo!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(DATE_RULE, DATE_MSG)
  mfgDate?: string;

  @ApiProperty()
  @Matches(DATE_RULE, DATE_MSG)
  expiryDate!: string;

  @ApiProperty()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  mrp!: number;

  @ApiPropertyOptional({ description: 'Defaults to MRP.' })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  sellingPrice?: number;

  @ApiProperty({ description: 'Cost per pack.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  costPrice!: number;

  @ApiProperty()
  @IsInt()
  @IsPositive()
  qty!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  rack?: string;
}

export interface BatchView {
  id: number;
  medicineId: number;
  medicineName: string;
  packUnitId: number;
  packLabel: string;
  batchNo: string;
  mfgDate: string | null;
  expiryDate: string;
  daysToExpiry: number;
  mrp: number;
  sellingPrice: number;
  costPrice: number;
  qtyOnHand: number;
  stockValue: number;
  barcode: string | null;
  rack: string | null;
  supplierId: number | null;
  supplierName: string | null;
  grnNumber: string | null;
  status: BatchStatus;
  blockReason: string | null;
}

export type StockLevel = 'In Stock' | 'Low Stock' | 'Out of Stock';

export interface StockSummaryView {
  medicineId: number;
  code: string;
  medicineName: string;
  categoryName: string;
  rackLocation: string | null;
  /** Sellable packs: active, not expired. */
  availableQty: number;
  reorderLevel: number;
  batchCount: number;
  nearestExpiry: string | null;
  stockValue: number;
  stockLevel: StockLevel;
}

export interface MovementView {
  id: number;
  date: string;
  medicineId: number;
  medicineName: string;
  batchId: number;
  batchNo: string;
  movementType: string;
  refNo: string;
  inQty: number;
  outQty: number;
  /** Packs in the batch after this movement. */
  balance: number;
  value: number;
  note: string | null;
}
