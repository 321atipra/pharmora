import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CustomerPaymentDto,
  CustomerPurchaseView,
  CustomerView,
  SaveCustomerDto,
} from './customer.dto';
import { CustomerService } from './customer.service';

@ApiTags('Customers')
@ApiBearerAuth()
@Controller('customers')
export class CustomerController {
  constructor(private readonly service: CustomerService) {}

  @Get()
  findAll(): Promise<CustomerView[]> {
    return this.service.findAll();
  }

  @Get('by-phone/:phone')
  findByPhone(@Param('phone') phone: string): Promise<CustomerView> {
    return this.service.findByPhone(phone);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<CustomerView> {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: SaveCustomerDto): Promise<CustomerView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveCustomerDto,
  ): Promise<CustomerView> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }

  @Get(':id/purchases')
  purchases(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<CustomerPurchaseView[]> {
    return this.service.purchases(id);
  }

  @Post(':id/payments')
  recordPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CustomerPaymentDto,
  ): Promise<CustomerView> {
    return this.service.recordPayment(id, dto);
  }
}
