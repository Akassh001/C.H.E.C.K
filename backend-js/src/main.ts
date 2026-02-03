import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as compression from 'compression';
import * as dns from 'dns';

// Force IPv4 first to avoid Node 17+ fetch/undici timeout issues with dual-stack
dns.setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'], // Enable full logging
  });

  app.use(compression());

  // Enable CORS for frontend (including WebSocket)
  app.enableCors({
    origin: '*', // Restrict this in production!
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  await app.listen(8000);
  console.log(`🚀 NestJS Backend running on: ${await app.getUrl()}`);
  console.log(`✅ WebSocket Gateway available at: ws://localhost:8000/nexus`);
}
bootstrap();
