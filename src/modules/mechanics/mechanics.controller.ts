import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { MechanicsService } from './mechanics.service';
import { CreateMechanicDto, UpdateMechanicDto } from './dto/mechanic.dto';

@ApiTags('Mechanics')
@ApiBearerAuth()
@Controller('mechanics')
@Roles(Role.ADMIN)
export class MechanicsController {
  constructor(private readonly mechanics: MechanicsService) {}

  @Get()
  list(@Query() query: PaginationDto & { status?: 'active' | 'suspended' | 'all' }) {
    return this.mechanics.list(query);
  }

  @Get('availability')
  availability() {
    return this.mechanics.availability();
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.mechanics.get(id);
  }

  @Post()
  create(@Body() dto: CreateMechanicDto, @CurrentUser() user: { id: string }) {
    return this.mechanics.create(dto, user.id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMechanicDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.mechanics.update(id, dto, user.id);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @CurrentUser() user: { id: string }) {
    return this.mechanics.delete(id, user.id);
  }
}
