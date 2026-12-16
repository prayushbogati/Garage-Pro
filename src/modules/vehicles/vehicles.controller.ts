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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { VehiclesService } from './vehicles.service';
import { CreateVehicleDto, UpdateVehicleDto, VehicleListDto } from './dto/vehicle.dto';

@ApiTags('Vehicles')
@ApiBearerAuth()
@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Get()
  list(@Query() query: VehicleListDto, @CurrentUser() user: { id: string; role: Role }) {
    return this.vehicles.list(query, user);
  }

  @Get('stats')
  @Roles(Role.ADMIN)
  stats() {
    return this.vehicles.stats();
  }

  @Get(':id/service-log')
  serviceLog(@Param('id') id: string, @CurrentUser() user: { id: string; role: Role }) {
    return this.vehicles.serviceLog(id, user);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: { id: string; role: Role }) {
    return this.vehicles.get(id, user);
  }

  @Post()
  create(@Body() dto: CreateVehicleDto, @CurrentUser() user: { id: string; role: Role }) {
    return this.vehicles.create(dto, user);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateVehicleDto,
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.vehicles.update(id, dto, user);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: { id: string; role: Role }) {
    return this.vehicles.delete(id, user);
  }

  @Post(':id/photo')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file: { size: number; mimetype: string; buffer: Buffer },
    @CurrentUser() user: { id: string; role: Role },
  ) {
    return this.vehicles.uploadPhoto(id, user, file);
  }
}
