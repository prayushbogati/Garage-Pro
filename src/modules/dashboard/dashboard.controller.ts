import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { DashboardService } from './dashboard.service';

interface RequestUser {
  id: string;
  role: Role;
}

@ApiTags('Dashboards')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}

  @Get('admin')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get admin dashboard summary' })
  @ApiOkResponse({
    description:
      'Admin dashboard with counts, pending approvals, recent customers/vehicles, and mechanic status',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          properties: {
            counts: {
              type: 'object',
              properties: {
                registeredCustomers: { type: 'number' },
                registeredVehicles: { type: 'number' },
                mechanics: { type: 'number' },
                ongoingServices: { type: 'number' },
              },
            },
            pendingApprovals: { type: 'array', items: { type: 'object' } },
            recentCustomers: { type: 'array', items: { type: 'object' } },
            recentVehicles: { type: 'array', items: { type: 'object' } },
            mechanics: { type: 'array', items: { type: 'object' } },
          },
        },
      },
    },
  })
  admin() {
    return this.dashboard.admin();
  }

  @Get('customer')
  @Roles(Role.CUSTOMER)
  @ApiOperation({ summary: 'Get customer dashboard' })
  @ApiOkResponse({
    description: 'Customer dashboard with recent requests and status shortcuts',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          properties: {
            recentRequests: { type: 'array', items: { type: 'object' } },
            shortcuts: {
              type: 'object',
              properties: {
                pending: { type: 'number' },
                approved: { type: 'number' },
                inProgress: { type: 'number' },
                completed: { type: 'number' },
                cancelled: { type: 'number' },
              },
            },
          },
        },
      },
    },
  })
  customer(@CurrentUser() user: RequestUser) {
    return this.dashboard.customer(user);
  }

  @Get('mechanic')
  @Roles(Role.MECHANIC)
  @ApiOperation({ summary: 'Get mechanic dashboard' })
  @ApiOkResponse({
    description: 'Mechanic dashboard with task counts by status',
    schema: {
      type: 'object',
      properties: {
        data: {
          type: 'object',
          properties: {
            tasks: {
              type: 'object',
              properties: {
                pending: { type: 'number' },
                inProgress: { type: 'number' },
                completed: { type: 'number' },
                cancelled: { type: 'number' },
              },
            },
          },
        },
      },
    },
  })
  mechanic(@CurrentUser() user: RequestUser) {
    return this.dashboard.mechanic(user);
  }
}
