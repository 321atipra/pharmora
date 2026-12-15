import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Max, Min } from 'class-validator';
import { IsLookup } from '../lookup/lookup.validator';

export class SavePackUnitDto {
  @ApiProperty({
    example: 'Strip',
    description: 'A Pack Type from Master Data.',
  })
  @IsString()
  @IsLookup('PACK_TYPE')
  packType!: string;

  @ApiProperty({ example: 10, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(100000)
  quantity!: number;

  @ApiProperty({
    example: 'Tablets',
    description: 'A Base Unit from Master Data.',
  })
  @IsString()
  @IsLookup('BASE_UNIT')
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
