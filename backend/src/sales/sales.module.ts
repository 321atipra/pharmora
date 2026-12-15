import { Module } from '@nestjs/common';
import { CustomerModule } from '../customer/customer.module';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  imports: [CustomerModule],
  controllers: [SalesController],
  providers: [SalesService],
})
export class SalesModule {}
