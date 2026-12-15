import { Module } from '@nestjs/common';
import { SupplierModule } from '../supplier/supplier.module';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';

@Module({
  imports: [SupplierModule],
  controllers: [StockController],
  providers: [StockService],
  exports: [StockService],
})
export class StockModule {}
