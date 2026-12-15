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
import { MedicineView, SaveMedicineDto } from './medicine.dto';
import { MedicineService } from './medicine.service';

@ApiTags('Medicines')
@ApiBearerAuth()
@Controller('medicines')
export class MedicineController {
  constructor(private readonly service: MedicineService) {}

  @Get()
  findAll(): Promise<MedicineView[]> {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number): Promise<MedicineView> {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: SaveMedicineDto): Promise<MedicineView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SaveMedicineDto,
  ): Promise<MedicineView> {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
