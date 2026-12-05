import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import type { AppConfig } from './config/configuration';

/**
 * Prefer monorepo `.env` values over ambient process env for local runs.
 * Nest ConfigModule does not override existing process.env keys from env files.
 */
function preloadEnvFiles(): void {
  const candidates = [
    resolve(__dirname, '..', '.env'),
    resolve(__dirname, '..', '..', '.env'),
  ];

  for (const filePath of candidates) {
    if (!existsSync(filePath)) {
      continue;
    }

    const content = readFileSync(filePath, 'utf8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }

      const separator = line.indexOf('=');
      if (separator <= 0) {
        continue;
      }

      const key = line.slice(0, separator).trim();
      let value = line.slice(separator + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      process.env[key] = value;
    }
  }
}

async function bootstrap(): Promise<void> {
  preloadEnvFiles();

  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  const port = configService.getOrThrow<AppConfig['port']>('port');
  const nodeEnv = configService.getOrThrow<AppConfig['nodeEnv']>('nodeEnv');
  const corsOrigins = configService.getOrThrow<AppConfig['corsOrigins']>('corsOrigins');
  const apiBaseUrl = configService.getOrThrow<AppConfig['apiBaseUrl']>('apiBaseUrl');

  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );
  app.useGlobalFilters(new GlobalHttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('LMS API')
      .setDescription(
        'Learning Management System REST API. Auth uses HTTP-only cookies (`lms_access`, `lms_refresh`). Tokens are never returned in JSON bodies.',
      )
      .setVersion('1.0')
      .addServer(apiBaseUrl)
      .addCookieAuth('lms_access')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document, {
      useGlobalPrefix: true,
    });
  }

  await app.listen(port);
  logger.log(`Backend listening on http://localhost:${port}`);
  logger.log(`API base path: http://localhost:${port}/api/v1`);
  if (nodeEnv !== 'production') {
    logger.log(`Swagger UI: http://localhost:${port}/api/v1/docs`);
  }
}

void bootstrap();
