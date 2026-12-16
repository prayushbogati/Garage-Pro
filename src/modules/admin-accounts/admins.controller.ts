import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AdminsService } from './admins.service';
import { CreateAdminDto, UpdateAccountStatusDto } from './dto/admin.dto';

@ApiTags('Admins')
@ApiBearerAuth()
@Controller('admins')
@Roles(Role.ADMIN)
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Post()
  create(@Body() dto: CreateAdminDto, @CurrentUser() user: { id: string }) {
    return this.admins.create(dto, user.id);
  }

  @Get()
  list() {
    return this.admins.list();
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.admins.updateStatus(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.admins.delete(id, user.id);
  }
}
