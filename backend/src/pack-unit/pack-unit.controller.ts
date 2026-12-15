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
import { PackUnitView, SavePackUnitDto } from './pack-unit.dto';
import { PackUnitService } from './pack-unit.service';

@ApiTags('Pack Sizes')
@ApiBearerAuth()
@Controller('pack-units')
export class PackUnitController {
  constructor(private readonly service: PackUnitService) {}

  @Get()
  findAll(): Promise<PackUnitView[]> {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: SavePackUnitDto): Promise<PackUnitView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SavePackUnitDto,
  ): Promise<PackUnitView> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
