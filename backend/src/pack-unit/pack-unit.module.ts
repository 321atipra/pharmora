import { Module } from '@nestjs/common';
import { PackUnitController } from './pack-unit.controller';
import { PackUnitService } from './pack-unit.service';

@Module({
  controllers: [PackUnitController],
  providers: [PackUnitService],
})
export class PackUnitModule {}
