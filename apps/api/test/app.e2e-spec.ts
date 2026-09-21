import { Controller, Get, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module';

/** Route volontairement non marquée `@Public()`, pour vérifier la fermeture par défaut. */
@Controller('protected-probe')
class ProtectedProbeController {
  @Get()
  get(): string {
    return 'ne doit jamais être atteint';
  }
}

describe('API (bout en bout, base réelle)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [ProtectedProbeController],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health répond sans connexion et vérifie la base', async () => {
    const response = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(response.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('une route non publique est fermée par défaut', async () => {
    const response = await request(app.getHttpServer()).get('/api/protected-probe').expect(401);
    expect(response.body).toEqual({
      statusCode: 401,
      error: 'Unauthorized',
      message: 'Connexion requise',
    });
  });
});
