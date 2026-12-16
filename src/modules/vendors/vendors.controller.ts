import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { VendorsService } from './vendors.service';
import { VendorDto } from './dto/vendor.dto';

@ApiTags('Vendors')
@ApiBearerAuth()
@Controller('vendors')
@Roles(Role.ADMIN)
export class VendorsController {
  constructor(private readonly vendors: VendorsService) {}

  @Get()
  list(@Query() query: PaginationDto & { status?: 'active' | 'inactive' | 'all' }) {
    return this.vendors.list(query);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.vendors.get(id);
  }

  @Post()
  create(@Body() dto: VendorDto) {
    return this.vendors.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: VendorDto) {
    return this.vendors.update(id, dto);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.vendors.delete(id);
  }
}
