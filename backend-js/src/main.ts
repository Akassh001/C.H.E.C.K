import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as compression from 'compression';
import * as dns from 'dns';

// Force IPv4 first to avoid Node 17+ fetch/undici timeout issues with dual-stack
dns.setDefaultResultOrder('ipv4first');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(compression());
  // Enable CORS for frontend
  app.enableCors({
    origin: '*', // Restrict this in production!
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  });

  await app.listen(8000);
  console.log(`🚀 NestJS Backend running on: ${await app.getUrl()}`);
}
bootstrap();
