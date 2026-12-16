import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { GarageSettingsService } from './garage-settings.service';
import { UpdateGarageSettingsDto } from './dto/garage-settings.dto';

@ApiTags('Garage settings')
@ApiBearerAuth()
@Controller('settings/garage')
@Roles(Role.ADMIN)
export class GarageSettingsController {
  constructor(private readonly settings: GarageSettingsService) {}

  @Get()
  get() {
    return this.settings.get();
  }

  @Put()
  update(@Body() dto: UpdateGarageSettingsDto, @CurrentUser() user: { id: string }) {
    return this.settings.update(dto, user.id);
  }
}
