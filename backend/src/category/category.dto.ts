import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { API_STATUSES, type ApiStatus } from '../common/status';
import { IsLookup } from '../lookup/lookup.validator';

export class GstRateDto {
  @ApiProperty({ example: 12, description: 'A GST slab from Master Data.' })
  @IsInt()
  @IsLookup('GST_SLAB')
  rate!: number;

  @ApiProperty({ example: '2026-04-01', description: 'yyyy-MM-dd' })
  @IsDateString({ strict: true })
  effectiveFrom!: string;
}

export class UpdateCategoryDto {
  @ApiProperty({ example: 'Antipyretics', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'ANLG', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  code?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export class CreateCategoryDto extends UpdateCategoryDto {
  @ApiPropertyOptional({
    description:
      'Leave empty for a top-level category; set it to create a sub-category.',
  })
  @IsOptional()
  @IsInt()
  parentId?: number;

  @ApiPropertyOptional({
    example: 12,
    description: 'Required for a sub-category; a GST slab from Master Data.',
  })
  @ValidateIf((o: CreateCategoryDto) => o.parentId !== undefined)
  @IsInt()
  @IsLookup('GST_SLAB')
  gstRate?: number;

  @ApiPropertyOptional({
    example: '2026-04-01',
    description: 'Defaults to today.',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  gstEffectiveFrom?: string;
}

export interface CategoryView {
  id: number;
  name: string;
  parentId: number | null;
  code: string | null;
  description: string | null;
  status: ApiStatus;
  /** Rate in force today (sub-categories only). */
  defaultGstSlab: number | null;
  /** Every rate with the date it starts, oldest first (sub-categories only). */
  gstHistory: { rate: number; effectiveFrom: string }[];
  /** Medicines in this sub-category, or in all sub-categories of a category. */
  medicineCount: number;
}
