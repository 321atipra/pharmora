import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { API_STATUSES, type ApiStatus } from '../common/status';
import { LOOKUP_TYPE_KEYS, type LookupType } from './lookup.types';

export class UpdateLookupDto {
  @ApiProperty({ example: 'Net 21' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  value!: string;

  @ApiPropertyOptional({ example: 10, minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sortOrder?: number;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export class CreateLookupDto extends UpdateLookupDto {
  @ApiProperty({ enum: LOOKUP_TYPE_KEYS })
  @IsIn(LOOKUP_TYPE_KEYS)
  type!: LookupType;
}

export interface LookupView {
  id: number;
  type: LookupType;
  value: string;
  sortOrder: number;
  status: ApiStatus;
  isSystem: boolean;
  /** How many saved records use this value. */
  inUse: number;
}

export interface LookupTypeView {
  type: LookupType;
  label: string;
  numeric: boolean;
  maxLength: number;
}
