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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { PurchaseOrderView, SavePurchaseOrderDto } from './purchase-order.dto';
import { PurchaseOrderService } from './purchase-order.service';

@ApiTags('Purchase orders')
@ApiBearerAuth()
@Controller('purchase-orders')
export class PurchaseOrderController {
  constructor(private readonly service: PurchaseOrderService) {}

  @Get()
  @ApiQuery({ name: 'status', required: false })
  findAll(@Query('status') status?: string): Promise<PurchaseOrderView[]> {
    return this.service.findAll(status);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<PurchaseOrderView> {
    return this.service.findOne(id);
  }

  /** Saves a draft; the PO number is given here. */
  @Post()
  create(@Body() dto: SavePurchaseOrderDto): Promise<PurchaseOrderView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SavePurchaseOrderDto,
  ): Promise<PurchaseOrderView> {
    return this.service.update(id, dto);
  }

  @Post(':id/approve')
  approve(@Param('id', ParseIntPipe) id: number): Promise<PurchaseOrderView> {
    return this.service.approve(id);
  }

  @Post(':id/cancel')
  cancel(@Param('id', ParseIntPipe) id: number): Promise<PurchaseOrderView> {
    return this.service.cancel(id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
