import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { API_STATUSES, type ApiStatus } from '../common/status';

export class SaveCompositionDto {
  @ApiProperty({ example: 'Paracetamol', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'Fever, pain', maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  usedFor?: string;

  @ApiProperty({ enum: API_STATUSES })
  @IsIn(API_STATUSES)
  status!: ApiStatus;
}

export interface CompositionView {
  id: number;
  name: string;
  usedFor: string | null;
  status: ApiStatus;
  medicineCount: number;
}
