import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  AddServiceRequestItemDto,
  AssignMechanicDto,
  CancelServiceRequestDto,
  CreateServiceRequestDto,
  ServiceRequestListDto,
  UpdateServiceRequestStatusDto,
} from './dto/service-request.dto';
import { ServiceRequestsService } from './service-requests.service';

interface RequestUser {
  id: string;
  role: Role;
}

@ApiTags('Service Requests')
@ApiBearerAuth()
@Controller('service-requests')
export class ServiceRequestsController {
  constructor(private readonly service: ServiceRequestsService) {}

  @Post()
  @Roles(Role.CUSTOMER)
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  create(
    @Body() dto: CreateServiceRequestDto,
    @CurrentUser() user: RequestUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.service.create(dto, user, idempotencyKey);
  }

  @Get()
  @Roles(Role.CUSTOMER, Role.ADMIN)
  list(@Query() query: ServiceRequestListDto, @CurrentUser() user: RequestUser) {
    return this.service.list(query, user);
  }

  @Get('mechanic/tasks')
  @Roles(Role.MECHANIC)
  mechanicTasks(@Query() query: ServiceRequestListDto, @CurrentUser() user: RequestUser) {
    return this.service.mechanicTasks(query, user);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.get(id, user);
  }

  @Post(':id/approve')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  approve(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.service.approve(id, user);
  }

  @Post(':id/assign')
  @Roles(Role.ADMIN)
  @HttpCode(200)
  assign(
    @Param('id') id: string,
    @Body() dto: AssignMechanicDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.assign(id, dto.mechanicId, user);
  }

  @Post(':id/cancel')
  @Roles(Role.CUSTOMER, Role.ADMIN)
  @HttpCode(200)
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelServiceRequestDto,
    @CurrentUser() user: RequestUser,
  ) {
    return user.role === 'ADMIN'
      ? this.service.cancelAdmin(id, dto, user)
      : this.service.cancelCustomer(id, dto, user);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN, Role.MECHANIC)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateServiceRequestStatusDto,
    @CurrentUser() user: RequestUser,
  ) {
    return user.role === 'ADMIN'
      ? this.service.updateAdminStatus(id, dto, user)
      : this.service.updateMechanicStatus(id, dto, user);
  }

  @Post(':id/items')
  @Roles(Role.ADMIN, Role.MECHANIC)
  addItem(
    @Param('id') id: string,
    @Body() dto: AddServiceRequestItemDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.addItem(id, dto, user);
  }

  @Delete(':id/items/:itemId')
  @Roles(Role.ADMIN, Role.MECHANIC)
  removeItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.service.removeItem(id, itemId, user);
  }
}
