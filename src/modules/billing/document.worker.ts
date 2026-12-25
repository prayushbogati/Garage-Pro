import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import PDFDocument from 'pdfkit';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { StorageService } from '../../infra/storage/storage.service';

@Injectable()
export class DocumentWorker implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    const redisUrl = new URL(this.config.getOrThrow<string>('REDIS_URL'));
    this.worker = new Worker(
      'documents',
      async (job) => {
        await this.process(job.name, job.id ?? '', job.data);
      },
      {
        connection: {
          host: redisUrl.hostname,
          port: Number(redisUrl.port || '6379'),
          password: redisUrl.password ? decodeURIComponent(redisUrl.password) : undefined,
        },
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  private async process(name: string, outboxJobId: string, payload: Record<string, unknown>) {
    const jobId = String(payload.jobId ?? outboxJobId);
    await this.redis.client.set(
      `export:${jobId}`,
      JSON.stringify({ status: 'PROCESSING', kind: payload.kind }),
      'EX',
      86400,
    );
    try {
      let buffer: Buffer;
      let contentType: string;
      let prefix: string;
      if (name === 'document.invoice_statement') {
        buffer = await this.buildStatement(String(payload.customerId));
        contentType = 'application/pdf';
        prefix = `statements/${payload.customerId}`;
      } else if (name === 'document.payment_ledger') {
        buffer = await this.buildLedger();
        contentType = 'text/csv';
        prefix = 'ledger';
      } else {
        throw new Error(`Unsupported document job: ${name}`);
      }
      const key = await this.storage.putDocument(prefix, buffer, contentType);
      const downloadUrl = await this.storage.getSignedUrl(key);
      await this.redis.client.set(
        `export:${jobId}`,
        JSON.stringify({
          status: 'READY',
          kind: payload.kind,
          downloadUrl,
          expiresInSeconds: 3600,
        }),
        'EX',
        86400,
      );
    } catch (error: unknown) {
      await this.redis.client.set(
        `export:${jobId}`,
        JSON.stringify({
          status: 'FAILED',
          kind: payload.kind,
          error: error instanceof Error ? error.message : 'Export failed',
        }),
        'EX',
        86400,
      );
      throw error;
    }
  }

  private async buildStatement(customerId: string): Promise<Buffer> {
    const customer = await this.prisma.db.customer.findUnique({ where: { id: customerId } });
    const invoices = await this.prisma.db.invoice.findMany({
      where: { customerId },
      include: { payments: true },
      orderBy: { createdAt: 'desc' },
    });
    const lines = [`Customer: ${customer?.name ?? customerId}`];
    for (const invoice of invoices) {
      const paid = invoice.payments
        .filter((payment) => payment.status === 'SUCCESS')
        .reduce((sum, payment) => sum.plus(payment.amount), new Prisma.Decimal(0));
      lines.push(
        `${invoice.code}: Rs. ${invoice.total.toFixed(2)} (${invoice.status}), paid ${paid.toFixed(2)}`,
      );
    }
    return this.pdf(`Garage Pro Account Statement`, lines);
  }

  private async buildLedger(): Promise<Buffer> {
    const payments = await this.prisma.db.payment.findMany({
      where: { status: 'SUCCESS' },
      include: { invoice: true },
      orderBy: { completedAt: 'desc' },
    });
    const rows = [
      'receiptNo,invoiceCode,amount,provider,reference,receivedAt',
      ...payments.map((payment) =>
        [
          payment.receiptNo ?? '',
          payment.invoice.code,
          payment.amount.toFixed(2),
          payment.provider,
          payment.providerRef ?? '',
          payment.completedAt?.toISOString() ?? '',
        ]
          .map((value) => `"${value.replace(/"/g, '""')}"`)
          .join(','),
      ),
    ];
    return Buffer.from(rows.join('\n'), 'utf8');
  }

  private pdf(title: string, lines: string[]): Promise<Buffer> {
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
