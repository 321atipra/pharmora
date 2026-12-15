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
  SaveSupplierDto,
  SupplierLedgerView,
  SupplierPaymentDto,
  SupplierView,
} from './supplier.dto';
import { SupplierService } from './supplier.service';

@ApiTags('Suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SupplierController {
  constructor(private readonly service: SupplierService) {}

  @Get()
  findAll(): Promise<SupplierView[]> {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<SupplierView> {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: SaveSupplierDto): Promise<SupplierView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveSupplierDto,
  ): Promise<SupplierView> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }

  /** Purchases, payments and returns with a running balance. */
  @Get(':id/ledger')
  ledger(@Param('id', ParseIntPipe) id: number): Promise<SupplierLedgerView[]> {
    return this.service.ledger(id);
  }

  @Post(':id/payments')
  recordPayment(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SupplierPaymentDto,
  ): Promise<SupplierLedgerView[]> {
    return this.service.recordPayment(id, dto);
  }
}
