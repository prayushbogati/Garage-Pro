import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Worker } from 'bullmq';
import nodemailer from 'nodemailer';

interface MailJob {
  to: string;
  subject: string;
  text: string;
}

@Injectable()
export class MailService implements OnModuleInit, OnModuleDestroy {
  private worker?: Worker;
  private readonly transporter;

  constructor(private readonly config: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port: config.getOrThrow<number>('SMTP_PORT'),
      secure: false,
    });
  }

  async onModuleInit(): Promise<void> {
    this.worker = new Worker(
      'mail',
      async (job: Job<MailJob>) => {
        await this.send(job.data);
      },
      {
        connection: { url: this.config.getOrThrow<string>('REDIS_URL') },
      },
    );
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close();
  }

  async send(input: MailJob): Promise<void> {
    await this.transporter.sendMail({
      from: this.config.getOrThrow<string>('SMTP_FROM'),
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
  }
}
