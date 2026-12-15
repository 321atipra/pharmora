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
  CategoryView,
  CreateCategoryDto,
  GstRateDto,
  UpdateCategoryDto,
} from './category.dto';
import { CategoryService } from './category.service';

@ApiTags('Categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoryController {
  constructor(private readonly service: CategoryService) {}

  /** Categories and sub-categories in one flat list (sub-categories carry parentId). */
  @Get()
  findAll(): Promise<CategoryView[]> {
    return this.service.findAll();
  }

  @Post()
  create(@Body() dto: CreateCategoryDto): Promise<CategoryView> {
    return this.service.create(dto);
  }

  @Put(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryView> {
    return this.service.update(id, dto);
  }

  @Post(':id/gst-rates')
  addGstRate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: GstRateDto,
  ): Promise<CategoryView> {
    return this.service.addGstRate(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.service.remove(id);
  }
}
