import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { Prisma, Role } from '@prisma/client';
import PDFDocument from 'pdfkit';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { AuditService } from '../../infra/audit/audit.service';
import { OutboxService } from '../../infra/outbox/outbox.service';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { StorageService } from '../../infra/storage/storage.service';
import { DateService } from './date.service';
import {
  InvoiceItemDto,
  InvoiceListDto,
  IssueInvoiceDto,
  RecordPaymentDto,
  ResolveDisputeDto,
  UpdateInvoiceDto,
} from './dto/billing.dto';
import { MoneyService } from './money.service';
import { RealtimeGateway } from '../../infra/socket/realtime.gateway';
import { NotificationEmitterService } from '../notifications/notification-emitter.service';
import { DashboardService } from '../dashboard/dashboard.service';

interface RequestUser {
  id: string;
  role: Role;
}

@Injectable()
export class BillingService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodeSequenceService,
    private readonly money: MoneyService,
    private readonly dates: DateService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly redis: RedisService,
    private readonly storage: StorageService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationEmitterService,
    private readonly dashboard: DashboardService,
  ) {}

  onModuleInit(): void {
    void this.runReconciliation().catch(() => undefined);
    this.timer = setInterval(
      () => {
        void this.runReconciliation().catch(() => undefined);
      },
      15 * 60 * 1000,
    );
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async list(query: InvoiceListDto, user: RequestUser) {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);
    const allowedSort = new Set(['code', 'status', 'createdAt', 'dueDate', 'total']);
    if (query.sort && !allowedSort.has(query.sort)) {
      throw new BadRequestException({ code: 'BAD_REQUEST', message: 'Invalid sort field' });
    }
    const where: Prisma.InvoiceWhereInput = {};
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
      where.customerId = customer.id;
    }
    if (query.status === 'paid') where.status = 'PAID';
    if (query.status === 'pending') where.status = { in: ['ISSUED', 'DISPUTED'] };
    if (query.status === 'disputed') where.status = 'DISPUTED';
    if (query.search) {
      where.OR = [
        { code: { contains: query.search, mode: 'insensitive' } },
        { serviceRequest: { code: { contains: query.search, mode: 'insensitive' } } },
      ];
    }
    const [total, invoices] = await Promise.all([
      this.prisma.db.invoice.count({ where }),
      this.prisma.db.invoice.findMany({
        where,
        include: { customer: true, serviceRequest: true, payments: true, items: true },
        orderBy: { [query.sort ?? 'createdAt']: query.order ?? 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const totalPages = Math.ceil(total / limit);
    return {
      data: invoices.map((invoice) => this.mapInvoice(invoice)),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async adminPayments(query: InvoiceListDto) {
    return this.list(query, { id: '', role: 'ADMIN' });
  }

  async get(id: string, user: RequestUser) {
    const invoice = await this.findOwned(id, user);
    return { data: this.mapInvoice(invoice) };
  }

  async customerSummary(user: RequestUser) {
    const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    const invoices = await this.prisma.db.invoice.findMany({
      where: { customerId: customer.id },
      include: { payments: true },
    });
    let settled = new Prisma.Decimal(0);
    let pending = new Prisma.Decimal(0);
    let annual = new Prisma.Decimal(0);
    const fiscalYear = this.dates.getFiscalYear(new Date());
    for (const invoice of invoices) {
      if (invoice.status === 'PAID') settled = settled.plus(invoice.total);
      if (invoice.status === 'ISSUED' || invoice.status === 'DISPUTED') {
        const paid = invoice.payments
          .filter((payment) => payment.status === 'SUCCESS')
          .reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
        pending = pending.plus(invoice.total.minus(paid));
      }
      if (this.dates.getFiscalYear(invoice.createdAt) === fiscalYear) {
        annual = annual.plus(invoice.total);
      }
    }
    return {
      data: {
        settled: settled.toFixed(2),
        pendingBalance: pending.toFixed(2),
        annualBilled: annual.toFixed(2),
        fiscalYear,
      },
    };
  }

  async updateInvoice(id: string, dto: UpdateInvoiceDto, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`);
      const invoice = await tx.invoice.findUnique({ where: { id }, include: { items: true } });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status !== 'DRAFT') {
        throw new ConflictException({
          code: 'INVOICE_NOT_EDITABLE',
          message: 'Invoice is not editable',
        });
      }
      const discount =
        dto.discount === undefined ? invoice.discount : new Prisma.Decimal(dto.discount);
      if (discount.gt(invoice.subtotal)) {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Discount exceeds subtotal',
        });
      }
      const settings = await tx.garageSettings.findUnique({ where: { id: 1 } });
      const totals = this.money.calculate(invoice.items, discount, settings?.taxPercent ?? 0);
      const updated = await tx.invoice.update({
        where: { id },
        data: {
          discount: totals.discount,
          tax: totals.tax,
          total: totals.total,
          ...(dto.dueDate ? { dueDate: this.parseDate(dto.dueDate, 'dueDate') } : {}),
        },
        include: { items: true, payments: true, customer: true, serviceRequest: true },
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'invoice.updated',
        entity: 'Invoice',
        entityId: id,
      });
      return updated;
    });
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
    return { data: this.mapInvoice(result) };
  }

  async addItem(id: string, dto: InvoiceItemDto, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`);
      const invoice = await tx.invoice.findUnique({ where: { id }, include: { items: true } });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status !== 'DRAFT') {
        throw new ConflictException({
          code: 'INVOICE_NOT_EDITABLE',
          message: 'Invoice is not editable',
        });
      }
      await tx.invoiceItem.create({
        data: {
          invoiceId: id,
          kind: dto.kind,
          description: dto.description.trim(),
          quantity: dto.quantity,
          unitPrice: new Prisma.Decimal(dto.unitPrice),
          lineTotal: new Prisma.Decimal(dto.unitPrice).times(dto.quantity),
          sortOrder: dto.sortOrder ?? invoice.items.length,
        },
      });
      return this.recomputeInTransaction(tx, id, user.id);
    });
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
    return { data: this.mapInvoice(result) };
  }

  async updateItem(id: string, itemId: string, dto: Partial<InvoiceItemDto>, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`);
      const invoice = await tx.invoice.findUnique({ where: { id } });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status !== 'DRAFT') {
        throw new ConflictException({
          code: 'INVOICE_NOT_EDITABLE',
          message: 'Invoice is not editable',
        });
      }
      const item = await tx.invoiceItem.findFirst({ where: { id: itemId, invoiceId: id } });
      if (!item)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice item not found' });
      const quantity = dto.quantity ?? item.quantity;
      const unitPrice =
        dto.unitPrice === undefined ? item.unitPrice : new Prisma.Decimal(dto.unitPrice);
      await tx.invoiceItem.update({
        where: { id: itemId },
        data: {
          ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
          quantity,
          unitPrice,
          lineTotal: unitPrice.times(quantity),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        },
      });
      return this.recomputeInTransaction(tx, id, user.id);
    });
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
    return { data: this.mapInvoice(result) };
  }

  async deleteItem(id: string, itemId: string, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`);
      const invoice = await tx.invoice.findUnique({ where: { id } });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status !== 'DRAFT') {
        throw new ConflictException({
          code: 'INVOICE_NOT_EDITABLE',
          message: 'Invoice is not editable',
        });
      }
      const deleted = await tx.invoiceItem.deleteMany({ where: { id: itemId, invoiceId: id } });
      if (deleted.count === 0)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice item not found' });
      return this.recomputeInTransaction(tx, id, user.id);
    });
    if (!result) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
    return { data: this.mapInvoice(result) };
  }

  async issue(id: string, dto: IssueInvoiceDto, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`);
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { customer: true, items: true, payments: true, serviceRequest: true },
      });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status !== 'DRAFT') {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Only DRAFT invoices can be issued',
        });
      }
      const settings = await tx.garageSettings.findUnique({ where: { id: 1 } });
      const dueDate = dto.dueDate
        ? this.parseDate(dto.dueDate, 'dueDate')
        : new Date(Date.now() + (settings?.defaultDueDays ?? 7) * 24 * 60 * 60 * 1000);
      const updated = await tx.invoice.update({
        where: { id },
        data: { status: 'ISSUED', issuedAt: new Date(), dueDate },
        include: { customer: true, items: true, payments: true, serviceRequest: true },
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'invoice.issued',
        entity: 'Invoice',
        entityId: id,
      });
      await this.outbox.add(tx, {
        type: 'invoice.issued',
        aggregateType: 'Invoice',
        aggregateId: id,
        payload: { invoiceId: id, customerId: invoice.customerId, dueDate: dueDate.toISOString() },
      });
      return updated;
    });
    await this.dashboard.invalidateAll();
    this.realtime.emit('invoice.issued', { invoiceId: result.id, customerId: result.customerId }, [
      result.customer.userId ? `user:${result.customer.userId}` : `user:${result.customerId}`,
      'role:ADMIN',
    ]);
    if (result.customer.userId)
      await this.notifications.create(
        result.customer.userId,
        'invoice.issued',
        'Invoice issued',
        `Invoice ${result.code} is ready for payment.`,
        { invoiceId: result.id },
      );
    return { data: this.mapInvoice(result) };
  }

  async recordPayment(
    id: string,
    dto: RecordPaymentDto,
    idempotencyKey: string | undefined,
    user: RequestUser,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException({
        code: 'BAD_REQUEST',
        message: 'Idempotency-Key header is required',
      });
    }
    const bodyHash = createHash('sha256').update(JSON.stringify(dto)).digest('hex');
    const existingKey = await this.prisma.db.payment.findUnique({
      where: { idempotencyKey },
      include: {
        invoice: { include: { customer: true, items: true, payments: true, serviceRequest: true } },
      },
    });
    if (existingKey) {
      const cached = await this.redis.client.get(`idempotency:payment:${idempotencyKey}`);
      if (cached && cached !== bodyHash) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED',
          message: 'Idempotency key was used with a different body',
        });
      }
      return { data: this.mapPayment(existingKey) };
    }

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Invoice" WHERE "id" = ${id} FOR UPDATE`);
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { payments: true, customer: true, items: true, serviceRequest: true },
      });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status === 'PAID') {
        throw new ConflictException({
          code: 'INVOICE_ALREADY_PAID',
          message: 'Invoice is already paid',
        });
      }
      if (invoice.status !== 'ISSUED' && invoice.status !== 'DISPUTED') {
        throw new ConflictException({
          code: 'INVOICE_NOT_EDITABLE',
          message: 'Payments require ISSUED or DISPUTED invoice',
        });
      }
      const successful = invoice.payments
        .filter((payment) => payment.status === 'SUCCESS')
        .reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
      const amount = new Prisma.Decimal(dto.amount);
      if (successful.plus(amount).gt(invoice.total)) {
        throw new ConflictException({
          code: 'PAYMENT_EXCEEDS_BALANCE',
          message: 'Payment exceeds invoice balance',
        });
      }
      const count = await tx.payment.count({ where: { invoiceId: id } });
      const receivedAt = dto.receivedAt ? this.parseDate(dto.receivedAt, 'receivedAt') : new Date();
      const payment = await tx.payment.create({
        data: {
          invoiceId: id,
          provider: dto.method,
          status: 'SUCCESS',
          amount,
          providerRef: dto.reference?.trim() || null,
          idempotencyKey,
          receiptNo: `RCP-${invoice.code}-${String(count + 1).padStart(4, '0')}`,
          recordedById: user.id,
          completedAt: receivedAt,
        },
        include: {
          invoice: {
            include: { customer: true, items: true, payments: true, serviceRequest: true },
          },
        },
      });
      const newSuccessful = successful.plus(amount);
      if (newSuccessful.eq(invoice.total)) {
        await tx.invoice.update({
          where: { id },
          data: { status: 'PAID', paidAt: receivedAt },
        });
      }
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'payment.recorded',
        entity: 'Payment',
        entityId: payment.id,
        meta: { invoiceId: id, amount: amount.toFixed(2), method: dto.method },
      });
      await this.outbox.add(tx, {
        type: 'payment.recorded',
        aggregateType: 'Payment',
        aggregateId: payment.id,
        payload: { paymentId: payment.id, invoiceId: id, amount: amount.toFixed(2) },
      });
      await this.redis.client.set(`idempotency:payment:${idempotencyKey}`, bodyHash, 'EX', 86400);
      return payment;
    });
    await this.dashboard.invalidateAll();
    this.realtime.emit(
      'payment.succeeded',
      { paymentId: result.id, invoiceId: result.invoiceId, amount: result.amount.toFixed(2) },
      [
        result.invoice.customer.userId ? `user:${result.invoice.customer.userId}` : 'role:ADMIN',
        'role:ADMIN',
      ],
    );
    if (result.invoice.customer.userId)
      await this.notifications.create(
        result.invoice.customer.userId,
        'payment.succeeded',
        'Payment recorded',
        `Payment of Rs. ${result.amount.toFixed(2)} was recorded for invoice ${result.invoice.code}.`,
        { invoiceId: result.invoiceId, paymentId: result.id },
      );
    return { data: this.mapPayment(result) };
  }

  async dispute(id: string, reason: string, user: RequestUser) {
    const invoice = await this.findOwned(id, user);
    if (!['ISSUED', 'PAID'].includes(invoice.status)) {
      throw new ConflictException({
        code: 'INVALID_STATE_TRANSITION',
        message: 'Invoice cannot be disputed',
      });
    }
    const updated = await this.prisma.invoice.update({
      where: { id },
      data: { status: 'DISPUTED', disputeReason: reason.trim() },
      include: { customer: true, items: true, payments: true, serviceRequest: true },
    });
    await this.prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: 'invoice.disputed',
        entity: 'Invoice',
        entityId: id,
        meta: { reason: reason.trim() },
      },
    });
    return { data: this.mapInvoice(updated) };
  }

  async resolveDispute(id: string, dto: ResolveDisputeDto, user: RequestUser) {
    const result = await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { payments: true, customer: true, items: true, serviceRequest: true },
      });
      if (!invoice)
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      if (invoice.status !== 'DISPUTED') {
        throw new ConflictException({
          code: 'INVALID_STATE_TRANSITION',
          message: 'Invoice is not disputed',
        });
      }
      if (dto.status === 'PAID') {
        const paid = invoice.payments
          .filter((payment) => payment.status === 'SUCCESS')
          .reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
        if (!paid.eq(invoice.total)) {
          throw new ConflictException({
            code: 'INVALID_STATE_TRANSITION',
            message: 'Invoice balance is not fully paid',
          });
        }
      }
      const updated = await tx.invoice.update({
        where: { id },
        data: {
          status: dto.status,
          disputeReason: dto.note.trim(),
          ...(dto.status === 'PAID' ? { paidAt: new Date() } : {}),
        },
        include: { customer: true, items: true, payments: true, serviceRequest: true },
      });
      await this.audit.log(tx, {
        actorId: user.id,
        action: 'invoice.dispute_resolved',
        entity: 'Invoice',
        entityId: id,
        meta: { status: dto.status, note: dto.note.trim() },
      });
      return updated;
    });
    return { data: this.mapInvoice(result) };
  }

  async receipt(id: string, user: RequestUser) {
    const invoice = await this.findOwned(id, user);
    if (invoice.status !== 'PAID') {
      throw new ConflictException({
        code: 'INVOICE_NOT_EDITABLE',
        message: 'Receipt is available only for PAID invoices',
      });
    }
    const pdf = await this.createPdf(`Garage Pro Receipt ${invoice.code}`, [
      `Invoice: ${invoice.code}`,
      `Customer: ${invoice.customer.name}`,
      `Total: Rs. ${invoice.total.toFixed(2)}`,
      `Paid At: ${invoice.paidAt?.toISOString() ?? ''}`,
    ]);
    const key = await this.storage.putDocument(`receipts/${invoice.id}`, pdf, 'application/pdf');
    const downloadUrl = await this.storage.getSignedUrl(key);
    return { data: { downloadUrl, expiresInSeconds: 3600 } };
  }

  async requestStatement(user: RequestUser) {
    const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
    if (!customer)
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'Customer not found' });
    const jobId = randomUUID();
    await this.redis.client.set(
      `export:${jobId}`,
      JSON.stringify({ status: 'QUEUED', kind: 'STATEMENT' }),
      'EX',
      86400,
    );
    await this.prisma.$transaction(async (tx) => {
      await this.outbox.add(tx, {
        type: 'document.invoice_statement',
        aggregateType: 'Customer',
        aggregateId: customer.id,
        payload: { jobId, customerId: customer.id, kind: 'STATEMENT' },
      });
    });
    return { data: { jobId, status: 'QUEUED' } };
  }

  async requestLedgerExport(user: RequestUser) {
    const jobId = randomUUID();
    await this.redis.client.set(
      `export:${jobId}`,
      JSON.stringify({ status: 'QUEUED', kind: 'LEDGER' }),
      'EX',
      86400,
    );
    await this.prisma.$transaction(async (tx) => {
      await this.outbox.add(tx, {
        type: 'document.payment_ledger',
        aggregateType: 'Admin',
        aggregateId: user.id,
        payload: { jobId, kind: 'LEDGER' },
      });
    });
    return { data: { jobId, status: 'QUEUED' } };
  }

  async exportStatus(jobId: string) {
    const value = await this.redis.client.get(`export:${jobId}`);
    if (!value) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Export not found' });
    return { data: JSON.parse(value) };
  }

  async runReconciliation(): Promise<void> {
    const completed = await this.prisma.db.serviceRequest.findMany({
      where: { status: 'COMPLETED', invoice: null },
      include: { items: { include: { catalogItem: true } } },
      take: 100,
    });
    for (const request of completed) {
      await this.prisma
        .$transaction(async (tx) => {
          const existing = await tx.invoice.findUnique({ where: { serviceRequestId: request.id } });
          if (existing) return;
          let subtotal = new Prisma.Decimal(0);
          const items = request.items.map((item, index) => {
            const lineTotal = item.unitPrice.times(item.quantity);
            subtotal = subtotal.plus(lineTotal);
            const kind =
              item.catalogItem?.type === 'PRODUCT'
                ? 'PART'
                : item.catalogItem?.type === 'SERVICE'
                  ? 'SERVICE'
                  : 'OTHER';
            return {
              serviceRequestItemId: item.id,
              kind: kind as 'PART' | 'SERVICE' | 'OTHER',
              description: item.description,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              lineTotal,
              sortOrder: index,
            };
          });
          const { code } = await this.codes.next(tx, 'INV');
          const invoice = await tx.invoice.create({
            data: {
              code,
              serviceRequestId: request.id,
              customerId: request.customerId,
              status: 'DRAFT',
              subtotal,
              discount: new Prisma.Decimal(0),
              tax: new Prisma.Decimal(0),
              total: subtotal,
              items: { create: items },
            },
          });
          await this.outbox.add(tx, {
            type: 'billing.reconciliation',
            aggregateType: 'Invoice',
            aggregateId: invoice.id,
            payload: { invoiceId: invoice.id, serviceRequestId: request.id },
          });
        })
        .catch((error) => {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            return;
          throw error;
        });
    }

    const overdue = await this.prisma.db.invoice.findMany({
      where: { status: 'ISSUED', dueDate: { lt: new Date() } },
    });
    for (const invoice of overdue) {
      const key = `invoice-overdue:${invoice.id}:${invoice.dueDate?.toISOString()}`;
      const existed = await this.redis.client.get(key);
      if (existed) continue;
      await this.redis.client.set(key, '1', 'EX', 86400 * 30);
      await this.prisma.$transaction(async (tx) => {
        await this.outbox.add(tx, {
          type: 'invoice.overdue',
          aggregateType: 'Invoice',
          aggregateId: invoice.id,
          payload: { invoiceId: invoice.id, customerId: invoice.customerId },
        });
      });
    }
  }

  private async recomputeInTransaction(tx: Prisma.TransactionClient, id: string, actorId: string) {
    const invoice = await tx.invoice.findUnique({ where: { id }, include: { items: true } });
    if (!invoice) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
    const settings = await tx.garageSettings.findUnique({ where: { id: 1 } });
    const totals = this.money.calculate(invoice.items, invoice.discount, settings?.taxPercent ?? 0);
    await tx.invoice.update({
      where: { id },
      data: { subtotal: totals.subtotal, tax: totals.tax, total: totals.total },
    });
    await this.audit.log(tx, {
      actorId,
      action: 'invoice.items_updated',
      entity: 'Invoice',
      entityId: id,
    });
    return tx.invoice.findUnique({
      where: { id },
      include: { customer: true, items: true, payments: true, serviceRequest: true },
    });
  }

  private async findOwned(id: string, user: RequestUser) {
    const invoice = await this.prisma.db.invoice.findUnique({
      where: { id },
      include: { customer: true, items: true, payments: true, serviceRequest: true },
    });
    if (!invoice) throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
    if (user.role === 'CUSTOMER') {
      const customer = await this.prisma.db.customer.findFirst({ where: { userId: user.id } });
      if (!customer || invoice.customerId !== customer.id) {
        throw new NotFoundException({ code: 'NOT_FOUND', message: 'Invoice not found' });
      }
    }
    return invoice;
  }

  private mapInvoice(invoice: {
    id: string;
    code: string;
    status: string;
    subtotal: Prisma.Decimal;
    discount: Prisma.Decimal;
    tax: Prisma.Decimal;
    total: Prisma.Decimal;
    issuedAt: Date | null;
    dueDate: Date | null;
    paidAt: Date | null;
    disputeReason: string | null;
    createdAt: Date;
    customer: { id: string; code: string; name: string };
    serviceRequest: { id: string; code: string };
    items: Array<{
      id: string;
      kind: string;
      description: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      lineTotal: Prisma.Decimal;
      sortOrder: number;
    }>;
    payments: Array<{
      id: string;
      status: string;
      amount: Prisma.Decimal;
      provider: string;
      providerRef: string | null;
      receiptNo: string | null;
      completedAt: Date | null;
    }>;
  }) {
    const paid = invoice.payments
      .filter((payment) => payment.status === 'SUCCESS')
      .reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
    return {
      id: invoice.id,
      code: invoice.code,
      status: invoice.status,
      subtotal: invoice.subtotal.toFixed(2),
      discount: invoice.discount.toFixed(2),
      tax: invoice.tax.toFixed(2),
      total: invoice.total.toFixed(2),
      paidAmount: paid.toFixed(2),
      balance: invoice.total.minus(paid).toFixed(2),
      issuedAt: invoice.issuedAt,
      issuedAtBs: invoice.issuedAt ? this.dates.toBs(invoice.issuedAt) : null,
      dueDate: invoice.dueDate,
      dueDateBs: invoice.dueDate ? this.dates.toBs(invoice.dueDate) : null,
      paidAt: invoice.paidAt,
      paidAtBs: invoice.paidAt ? this.dates.toBs(invoice.paidAt) : null,
      disputeReason: invoice.disputeReason,
      customer: invoice.customer,
      serviceRequest: invoice.serviceRequest,
      items: invoice.items.map((item) => ({
        id: item.id,
        kind: item.kind,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice.toFixed(2),
        lineTotal: item.lineTotal.toFixed(2),
        sortOrder: item.sortOrder,
      })),
      payments: invoice.payments.map((payment) => ({
        id: payment.id,
        status: payment.status,
        amount: payment.amount.toFixed(2),
        provider: payment.provider,
        reference: payment.providerRef,
        receiptNo: payment.receiptNo,
        receivedAt: payment.completedAt,
      })),
    };
  }

  private mapPayment(payment: {
    id: string;
    invoiceId: string;
    provider: string;
    status: string;
    amount: Prisma.Decimal;
    providerRef: string | null;
    receiptNo: string | null;
    completedAt: Date | null;
  }) {
    return {
      id: payment.id,
      invoiceId: payment.invoiceId,
      method: payment.provider,
      status: payment.status,
      amount: payment.amount.toFixed(2),
      reference: payment.providerRef,
      receiptNo: payment.receiptNo,
      receivedAt: payment.completedAt,
    };
  }

  private parseDate(value: string, field: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException({
        code: 'VALIDATION_FAILED',
        message: 'Invalid date',
        details: [{ field, code: 'INVALID_FORMAT', message: 'Enter a valid ISO date' }],
      });
    }
    return date;
  }

  private createPdf(title: string, lines: string[]): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const document = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];
      document.on('data', (chunk: Buffer) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);
      document.fontSize(18).text(title);
      document.moveDown();
      lines.forEach((line) => document.fontSize(11).text(line));
      document.end();
    });
  }
}
