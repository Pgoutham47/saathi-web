import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule, ObserveInstrument } from './app.module.js';
import { configureApp } from './app.setup.js';
import { checkProductionConfig } from './config/production.js';

async function bootstrap() {
  // In production, refuse to start with unsafe settings (log delivery of codes, missing keys, http origin...).
  const { errors, warnings } = checkProductionConfig(process.env);
  const logger = new Logger('Config');
  for (const w of warnings) logger.warn(w);
  if (errors.length) {
    for (const e of errors) logger.error(e);
    throw new Error(`Refusing to start: ${errors.length} production setting(s) to fix (see above).`);
  }
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { instrument: ObserveInstrument });
  configureApp(app);
  await app.listen(process.env.PORT ?? 4000);
}
await bootstrap();
