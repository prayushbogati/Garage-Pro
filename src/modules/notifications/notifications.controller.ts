import { Controller, Get, Patch, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import {
  NotificationListDto,
  NotificationListResponseDto,
  ReadNotificationDto,
  ReadResponseDto,
  BulkReadResponseDto,
} from './dto/notification.dto';

interface RequestUser {
  id: string;
  role: Role;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications for current user' })
  @ApiOkResponse({ type: NotificationListResponseDto })
  list(@CurrentUser() user: RequestUser, @Query() query: NotificationListDto) {
    return this.notifications.list(
      user,
      query.page,
      query.limit,
      query.sort,
      query.order,
      query.search,
    );
  }

  @Patch(':id/read')
  @ApiOperation({ summary: 'Mark notification as read' })
  @ApiOkResponse({ type: ReadResponseDto })
  read(@Param() params: ReadNotificationDto, @CurrentUser() user: RequestUser) {
    return this.notifications.read(params.id, user);
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all unread notifications as read' })
  @ApiOkResponse({ type: BulkReadResponseDto })
  readAll(@CurrentUser() user: RequestUser) {
    return this.notifications.readAll(user);
  }
}
