import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, Max, Min } from 'class-validator';

/** Same choices as the frontend Pack Size form. */
export const PACK_TYPES = [
  'Strip',
  'Bottle',
  'Box',
  'Tube',
  'Vial',
  'Ampoule',
  'Sachet',
  'Jar',
  'Pouch',
  'Other',
];
export const BASE_UNITS = [
  'Tablets',
  'Capsules',
  'ml',
  'g',
  'Units',
  'Doses',
  'Pieces',
];

export class SavePackUnitDto {
  @ApiProperty({ enum: PACK_TYPES, example: 'Strip' })
  @IsIn(PACK_TYPES)
  packType!: string;

  @ApiProperty({ example: 10, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(100000)
  quantity!: number;

  @ApiProperty({ enum: BASE_UNITS, example: 'Tablets' })
  @IsIn(BASE_UNITS)
  baseUnit!: string;
}

export interface PackUnitView {
  id: number;
  packType: string;
  quantity: number;
  baseUnit: string;
  /** e.g. "Strip of 10 Tablets". */
  name: string;
  medicineCount: number;
}
