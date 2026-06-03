import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, RequestMethod } from '@nestjs/common';
import { json, urlencoded } from 'express';
import helmet from 'helmet';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const compression = require('compression');
import { AppModule } from './app.module';
import { winstonConfig } from './common/logger/winston.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: winstonConfig,
  });

  // Enable trust proxy for secure HTTP-only cookies behind reverse proxies (like Render)
  app.getHttpAdapter().getInstance().set('trust proxy', 1);

  const logger = new Logger('Bootstrap');

  // ── Security Headers ──────────────────────────────────────────────────────
  app.use(helmet());

  // ── Compression ──────────────────────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-unsafe-call
  app.use(compression());

  // ── Body Parser Limits ────────────────────────────────────────────────────
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ extended: true, limit: '10mb' }));

  // ── CORS ──────────────────────────────────────────────────────────────────
  const allowedOrigins = (process.env.ALLOWED_ORIGINS ?? 'http://localhost:3000,http://localhost:3001,http://localhost:3003,https://test-edu-jet.vercel.app')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : '*',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // ── Global Validation Pipe ────────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // ── API Versioning ─────────────────────────────────────────────────────────
  app.setGlobalPrefix('api/v1', { 
    exclude: [
      'health',
      { path: '/', method: RequestMethod.GET }
    ] 
  });

  // ── Graceful Shutdown ─────────────────────────────────────────────────────
  app.enableShutdownHooks();

  // ── Start ─────────────────────────────────────────────────────────────────
  const port = parseInt(process.env.PORT ?? '5000', 10);
  await app.listen(port);

  logger.log(`\n🚀 EduSphere Admin API → http://localhost:${port}`);
  logger.log(`📊 Environment: ${process.env.NODE_ENV ?? 'development'}`);
  logger.log(`🏥 Health: http://localhost:${port}/health`);
  logger.log(`🔐 Login: http://localhost:${port}/api/auth/login\n`);
}

bootstrap().catch((err) => {
  console.error('Failed to start:', err);
  process.exit(1);
});
