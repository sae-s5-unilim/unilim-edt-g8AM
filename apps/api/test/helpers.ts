import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { ENV } from '../src/config/config.module';
import { loadEnv } from '../src/config/env';

/**
 * Démarre l'API complète sur la vraie base, avec l'utilisateur « connecté » choisi
 * (authentification bouchonnée). Sans utilisateur : personne n'est connecté.
 */
export async function createTestApp(
  devUser: string | undefined,
  controllers: (new (...args: never[]) => unknown)[] = [],
): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule], controllers })
    .overrideProvider(ENV)
    .useValue({ ...loadEnv(), DEV_USER: devUser })
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}

/** Suffixe unique, pour que les données de test ne rencontrent jamais celles de la démo. */
export const unique = (): string => Math.random().toString(36).slice(2, 8).toUpperCase();
