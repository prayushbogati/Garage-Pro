import { RequestMethod, UnprocessableEntityException, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get(ConfigService);
  const logger = app.get(Logger);

  app.useLogger(logger);
  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: 'health', method: RequestMethod.GET }],
  });
  app.use(helmet());
  app.enableCors({
    origin: config.getOrThrow<string[]>('app.corsOrigins'),
    credentials: false,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) =>
        new UnprocessableEntityException({
          code: 'VALIDATION_FAILED',
          message: 'Request validation failed',
          details: errors.map((error) => {
            const constraint = Object.keys(error.constraints ?? {})[0];
            const code =
              constraint === 'isEmail' || constraint === 'matches'
                ? 'INVALID_FORMAT'
                : constraint === 'isIn'
                  ? 'INVALID_ENUM'
                  : constraint === 'minLength'
                    ? 'TOO_SHORT'
                    : constraint === 'isDefined'
                      ? 'REQUIRED'
                      : 'INVALID_FORMAT';
            return {
              field: error.property,
              code,
              message: Object.values(error.constraints ?? {}).join(', ') || 'Invalid value',
            };
          }),
        }),
    }),
  );
  app.useGlobalFilters(app.get(AllExceptionsFilter));
  app.useGlobalInterceptors(app.get(ResponseInterceptor));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Garage Pro API')
    .setDescription('Garage Pro smart workshop management API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(config.getOrThrow<number>('app.port'));
}

void bootstrap();
