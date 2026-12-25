import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from '../src/app.module';
import { ErrorCode } from '../src/common/errors/error-codes';

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Garage Pro API')
      .setDescription('Garage Pro smart workshop management API')
      .setVersion('1.0')
      .addBearerAuth()
      .build(),
  );

  // Expose the ErrorCode enum as a shared schema so generated clients get
  // typed error codes (§7.1: export ErrorCode into openapi.json).
  document.components = document.components ?? {};
  document.components.schemas = document.components.schemas ?? {};
  document.components.schemas['ErrorCode'] = {
    type: 'string',
    enum: Object.values(ErrorCode),
    description: 'Stable machine-readable error code. Clients branch on code, not message.',
  };
  document.components.schemas['ErrorResponse'] = {
    type: 'object',
    required: ['code', 'message', 'requestId'],
    properties: {
      code: { $ref: '#/components/schemas/ErrorCode' },
      message: { type: 'string' },
      details: {
        type: 'array',
        items: {
          type: 'object',
          required: ['field', 'code', 'message'],
          properties: {
            field: { type: 'string' },
            code: { $ref: '#/components/schemas/ErrorCode' },
            message: { type: 'string' },
          },
        },
      },
      requestId: { type: 'string' },
    },
  };

  const outPath = join(__dirname, '..', 'openapi.json');
  writeFileSync(outPath, JSON.stringify(document, null, 2));
  // eslint-disable-next-line no-console
  console.log(`OpenAPI document written to ${outPath}`);

  await app.close();
}

void main();
