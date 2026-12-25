import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { SkipThrottle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import {
  DisputeInvoiceDto,
  InvoiceItemDto,
  InvoiceListDto,
  IssueInvoiceDto,
  RecordPaymentDto,
  ResolveDisputeDto,
  UpdateInvoiceDto,
} from './dto/billing.dto';
import { BillingService } from './billing.service';

interface RequestUser {
  id: string;
  role: Role;
}

@ApiTags('Invoices')
@ApiBearerAuth()
@Controller('invoices')
@SkipThrottle()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  @Roles(Role.CUSTOMER, Role.ADMIN)
  list(@Query() query: InvoiceListDto, @CurrentUser() user: RequestUser) {
    return this.billing.list(query, user);
  }

  @Get('summary')
  @Roles(Role.CUSTOMER)
  summary(@CurrentUser() user: RequestUser) {
    return this.billing.customerSummary(user);
  }

  @Get(':id')
  @Roles(Role.CUSTOMER, Role.ADMIN)
  get(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.billing.get(id, user);
  }

  @Get(':id/receipt')
  @Roles(Role.CUSTOMER, Role.ADMIN)
  receipt(@Param('id') id: string, @CurrentUser() user: RequestUser) {
    return this.billing.receipt(id, user);
  }

  @Post(':id/dispute')
  @Roles(Role.CUSTOMER)
  dispute(
    @Param('id') id: string,
    @Body() dto: DisputeInvoiceDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.billing.dispute(id, dto.reason, user);
  }

  @Post(':id/resolve-dispute')
  @Roles(Role.ADMIN)
  resolveDispute(
    @Param('id') id: string,
    @Body() dto: ResolveDisputeDto,
    @CurrentUser() user: RequestUser,
  ) {
    return this.billing.resolveDispute(id, dto, user);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateInvoiceDto, @CurrentUser() user: RequestUser) {
    return this.billing.updateInvoice(id, dto, user);
  }

  @Post(':id/issue')
  @Roles(Role.ADMIN)
  issue(@Param('id') id: string, @Body() dto: IssueInvoiceDto, @CurrentUser() user: RequestUser) {
    return this.billing.issue(id, dto, user);
  }

  @Post(':id/items')
  @Roles(Role.ADMIN)
  addItem(@Param('id') id: string, @Body() dto: InvoiceItemDto, @CurrentUser() user: RequestUser) {
    return this.billing.addItem(id, dto, user);
  }

  @Patch(':id/items/:itemId')
  @Roles(Role.ADMIN)
  updateItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: Partial<InvoiceItemDto>,
    @CurrentUser() user: RequestUser,
  ) {
    return this.billing.updateItem(id, itemId, dto, user);
  }

  @Delete(':id/items/:itemId')
  @Roles(Role.ADMIN)
  deleteItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.billing.deleteItem(id, itemId, user);
  }

  @Post(':id/record-payment')
  @Roles(Role.ADMIN)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  recordPayment(
    @Param('id') id: string,
    @Body() dto: RecordPaymentDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @CurrentUser() user: RequestUser,
  ) {
    return this.billing.recordPayment(id, dto, idempotencyKey, user);
  }

  @Post('statement')
  @Roles(Role.CUSTOMER)
  statement(@CurrentUser() user: RequestUser) {
    return this.billing.requestStatement(user);
  }
}

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('admin/payments')
@Roles(Role.ADMIN)
@SkipThrottle()
export class AdminPaymentsController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  list(@Query() query: InvoiceListDto) {
    return this.billing.adminPayments(query);
  }

  @Post('export')
  exportLedger(@CurrentUser() user: RequestUser) {
    return this.billing.requestLedgerExport(user);
  }
}

@ApiTags('Exports')
@ApiBearerAuth()
@Controller('exports')
@SkipThrottle()
export class ExportsController {
  constructor(private readonly billing: BillingService) {}

  @Get(':jobId')
  status(@Param('jobId') jobId: string) {
    return this.billing.exportStatus(jobId);
  }
}
