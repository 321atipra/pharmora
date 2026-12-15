import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { DATE_RULE } from '../common/rules';

export const PO_STATUS = {
  DRAFT: 'Draft',
  APPROVED: 'Approved',
  PARTIAL: 'Partially Received',
  RECEIVED: 'Received',
  CANCELLED: 'Cancelled',
} as const;

export class PurchaseOrderItemDto {
  @ApiProperty()
  @IsInt()
  medicineId!: number;

  @ApiProperty({ description: 'A pack unit the medicine is set up with.' })
  @IsInt()
  packUnitId!: number;

  @ApiProperty({ description: 'Packs ordered.' })
  @IsInt()
  @IsPositive()
  qty!: number;

  @ApiProperty({ description: 'Purchase rate per pack, excluding GST.' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  rate!: number;
}

export class SavePurchaseOrderDto {
  @ApiProperty()
  @IsInt()
  supplierId!: number;

  @ApiProperty({ example: '2026-12-15' })
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  orderDate!: string;

  @ApiPropertyOptional({ example: '2026-12-22' })
  @IsOptional()
  @Matches(DATE_RULE, { message: 'Date must be yyyy-MM-dd.' })
  expectedDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  remarks?: string;

  @ApiProperty({ type: [PurchaseOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Add at least one item.' })
  @ValidateNested({ each: true })
  @Type(() => PurchaseOrderItemDto)
  items!: PurchaseOrderItemDto[];
}

export interface PurchaseOrderItemView {
  id: number;
  medicineId: number;
  medicineName: string;
  packUnitId: number;
  packLabel: string;
  qty: number;
  /** Packs received so far on posted stock-ins. */
  receivedQty: number;
  rate: number;
  gstRate: number;
  lineTotal: number;
}

export interface PurchaseOrderView {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  orderDate: string;
  expectedDate: string | null;
  status: string;
  remarks: string | null;
  subTotal: number;
  gstTotal: number;
  grandTotal: number;
  items: PurchaseOrderItemView[];
}
