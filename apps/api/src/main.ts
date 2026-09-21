import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { loadEnv } from './config/env';

async function bootstrap(): Promise<void> {
  // En développement, le .env unique est à la racine du dépôt. En conteneur, les
  // variables sont fournies par docker compose et ce fichier n'existe pas.
  const envFile = resolve(__dirname, '../../../.env');
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
  const env = loadEnv();

  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(env.API_PORT);
}

void bootstrap();
