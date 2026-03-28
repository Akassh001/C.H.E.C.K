import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import * as compression from 'compression';
import * as dns from 'dns';

// Force IPv4 first to avoid Node 17+ fetch/undici timeout issues with dual-stack
dns.setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  // Global exception filter — catches all unhandled errors
  app.useGlobalFilters(new HttpExceptionFilter());

  // Graceful shutdown — close DB connections, finish in-flight requests
  app.enableShutdownHooks();

  app.use(compression());

  // Enable CORS for frontend (including WebSocket)
  app.enableCors({
    origin: [
      'https://check-neon-omega.vercel.app',
      'http://localhost:5173',
      'http://localhost:3000',
    ],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  const port = process.env.PORT || 8000;
  await app.listen(port);
  logger.log(`🚀 C.H.E.C.K. Backend running on: ${await app.getUrl()}`);
  logger.log(`✅ WebSocket Gateway available at: ws://localhost:${port}/nexus`);
}
bootstrap();
