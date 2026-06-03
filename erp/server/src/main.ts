import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggerService } from './config/logger/logger.service';
import helmet from 'helmet';
import { join } from 'path';
const cookieParser = require('cookie-parser');
const compression = require('compression');
const csurf = require('csurf');

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });

  // Enable trust proxy for secure HTTP-only cookies behind reverse proxies (like Render)
  app.set('trust proxy', 1);

  // Serve static uploads
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
  });

  // Custom Logger
  const logger = app.get(LoggerService);
  app.useLogger(logger);

  // Security Middleware
  app.use(helmet());
  app.use(compression());
  app.use(cookieParser());
  
  // Enable CORS
  app.enableCors({
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3003', 'https://test-edu-jet.vercel.app'],
    credentials: true,
  });

  // CSRF Protection (Double Submit Cookie) - skip for test/dev if needed, but keeping parity
  if (process.env.NODE_ENV === 'production') {
    app.use((csurf as any)({ cookie: true }));
  }

  // Versioning
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });
  app.setGlobalPrefix('api');

  // Global Pipes & Filters
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());

  // Graceful Shutdown
  app.enableShutdownHooks();

  const port = process.env.PORT || 4000;
  await app.listen(port);
  logger.log(`Application successfully started on port ${port}`, 'Bootstrap');
}
bootstrap();
