import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ApprovalsService } from './approvals.service';
import { BatchApproveDto, DeclineMechanicDto } from './dto/approval.dto';

@ApiTags('Mechanic approvals')
@ApiBearerAuth()
@Controller('admin/approvals')
@Roles(Role.ADMIN)
export class ApprovalsController {
  constructor(private readonly approvals: ApprovalsService) {}

  @Get()
  list(@Query('search') search?: string) {
    return this.approvals.list(search);
  }

  @Get('count')
  count() {
    return this.approvals.count();
  }

  @Post(':userId/approve')
  approve(@Param('userId') userId: string, @CurrentUser() user: { id: string }) {
    return this.approvals.approve(userId, user.id);
  }

  @Post(':userId/decline')
  decline(
    @Param('userId') userId: string,
    @Body() dto: DeclineMechanicDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.approvals.decline(userId, dto, user.id);
  }

  @Post('batch-approve')
  batchApprove(@Body() dto: BatchApproveDto, @CurrentUser() user: { id: string }) {
    return this.approvals.batchApprove(dto, user.id);
  }
}
