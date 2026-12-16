import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CatalogService } from './catalog.service';
import { AdjustStockDto, CatalogDto, ReceiveStockDto, WriteOffStockDto } from './dto/catalog.dto';

@ApiTags('Catalog')
@ApiBearerAuth()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(
    @Query()
    query: {
      page?: number;
      limit?: number;
      search?: string;
      sort?: string;
      order?: 'asc' | 'desc';
      type?: 'PRODUCT' | 'SERVICE';
    },
  ) {
    return this.catalog.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.catalog.get(id);
  }

  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CatalogDto) {
    return this.catalog.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(@Param('id') id: string, @Body() dto: Partial<CatalogDto>) {
    return this.catalog.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  delete(@Param('id') id: string) {
    return this.catalog.delete(id);
  }

  @Post(':id/photo')
  @Roles(Role.ADMIN)
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('photo', { storage: memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } }),
  )
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file: { size: number; mimetype: string; buffer: Buffer },
  ) {
    return this.catalog.uploadPhoto(id, file);
  }

  @Post(':id/stock/receive')
  @Roles(Role.ADMIN)
  receive(
    @Param('id') id: string,
    @Body() dto: ReceiveStockDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.catalog.receive(id, dto, user.id);
  }

  @Post(':id/stock/adjust')
  @Roles(Role.ADMIN)
  adjust(
    @Param('id') id: string,
    @Body() dto: AdjustStockDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.catalog.adjust(id, dto, user.id);
  }

  @Post(':id/stock/write-off')
  @Roles(Role.ADMIN)
  writeOff(
    @Param('id') id: string,
    @Body() dto: WriteOffStockDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.catalog.writeOff(id, dto, user.id);
  }

  @Get(':id/stock/movements')
  @Roles(Role.ADMIN)
  movements(
    @Param('id') id: string,
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('type') type?: string,
  ) {
    return this.catalog.movements(id, Number(page), Number(limit), type);
  }
}

@ApiTags('Inventory')
@ApiBearerAuth()
@Controller('inventory')
@Roles(Role.ADMIN)
export class InventoryController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('movements')
  globalMovements(
    @Query('page') page = '1',
    @Query('limit') limit = '10',
    @Query('type') type?: string,
  ) {
    return this.catalog.globalMovements(Number(page), Number(limit), type);
  }

  @Get('verify')
  verify() {
    return this.catalog.verifyLedger();
  }
}
