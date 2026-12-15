import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { API_STATUSES, type ApiStatus } from '../common/status';
import { IsLookup } from '../lookup/lookup.validator';

export const SCHEDULE_TYPES = ['OTC', 'H', 'H1', 'X'] as const;
export type ScheduleTypeValue = (typeof SCHEDULE_TYPES)[number];

export class MedicinePackDto {
  @ApiPropertyOptional({
    description: 'Existing pack id when editing; leave empty for a new pack.',
  })
  @IsOptional()
  @IsInt()
  id?: number;

  @ApiProperty({ example: 3 })
  @IsInt()
  packUnitId!: number;

  @ApiProperty({
    example: 'Tablet',
    description: 'Dosage form of this pack; a Medicine Type from Master Data.',
  })
  @IsString()
  @IsLookup('MEDICINE_TYPE')
  medicineType!: string;

  @ApiPropertyOptional({ example: '8901234567890' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  barcode?: string;

  @ApiProperty({ example: '30049099' })
  @Matches(/^\d{4,8}$/, { message: 'HSN code must be 4 to 8 digits.' })
  hsnCode!: string;
}

export class SaveMedicineDto {
  @ApiProperty({ example: 'Dolo 650' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  brandName!: string;

  @ApiPropertyOptional({ example: '650 mg' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  strength?: string;

  @ApiPropertyOptional({ example: 'Micro Labs' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  manufacturer?: string;

  @ApiProperty({
    example: 101,
    description: 'Sub-category id (GST comes from it).',
  })
  @IsInt()
  subCategoryId!: number;

  @ApiPropertyOptional({
    type: [Number],
    example: [1],
    description: 'Generic name ids, in display order (optional).',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  compositionIds?: number[];

  @ApiProperty({ enum: SCHEDULE_TYPES })
  @IsIn(SCHEDULE_TYPES)
  scheduleType!: ScheduleTypeValue;

  @ApiProperty()
  @IsBoolean()
  prescriptionRequired!: boolean;

  @ApiProperty({ example: 50 })
  @IsInt()
  @Min(0)
  reorderLevel!: number;

  @ApiPropertyOptional({ example: 'A-12' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  rackLocation?: string;

  @ApiProperty({ example: 30.5 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  mrp!: number;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;

  @ApiProperty({ type: [MedicinePackDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => MedicinePackDto)
  packs!: MedicinePackDto[];
}

export interface MedicineView {
  id: number;
  code: string;
  brandName: string;
  strength: string | null;
  /** Generic names joined, e.g. "Paracetamol + Caffeine". */
  genericName: string;
  compositions: { id: number; name: string }[];
  manufacturer: string;
  subCategoryId: number;
  subCategory: string;
  category: string;
  /** Rate in force today, from the sub-category. */
  gstSlab: number | null;
  scheduleType: ScheduleTypeValue;
  prescriptionRequired: boolean;
  reorderLevel: number;
  rackLocation: string | null;
  mrp: number;
  status: ApiStatus;
  /** Has stock or transactions, so it cannot be deleted (only deactivated). */
  inUse: boolean;
  packs: {
    id: number;
    packUnitId: number;
    packName: string;
    medicineType: string;
    sku: string;
    barcode: string | null;
    hsnCode: string;
  }[];
}
