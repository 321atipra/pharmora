import { Module } from '@nestjs/common';
import { SupplierModule } from '../supplier/supplier.module';
import { StockInController } from './stock-in.controller';
import { StockInService } from './stock-in.service';

@Module({
  imports: [SupplierModule],
  controllers: [StockInController],
  providers: [StockInService],
})
export class StockInModule {}
