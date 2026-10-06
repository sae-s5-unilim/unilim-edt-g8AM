import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { ENV } from '../src/config/config.module';
import { loadEnv } from '../src/config/env';
import { MailService, type Mail } from '../src/modules/mail/mail.service';

/**
 * Boîte aux lettres de test : garde les mails en mémoire au lieu de les envoyer, pour que les
 * tests vérifient ce qui part sans avoir besoin d'un serveur SMTP.
 */
export class MailboxDeTest {
  readonly mails: Mail[] = [];

  send(mail: Mail): Promise<void> {
    this.mails.push(mail);
    return Promise.resolve();
  }

  /** Le dernier mail reçu par cette adresse. */
  dernierPour(to: string): Mail | undefined {
    return this.mails.filter((mail) => mail.to === to).at(-1);
  }

  clear(): void {
    this.mails.length = 0;
  }
}

/**
 * Démarre l'API complète sur la vraie base, avec l'utilisateur « connecté » choisi
 * (authentification bouchonnée). Sans utilisateur : personne n'est connecté.
 */
export async function createTestApp(
  devUser: string | undefined,
  controllers: (new (...args: never[]) => unknown)[] = [],
  mailbox?: MailboxDeTest,
): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({ imports: [AppModule], controllers })
    .overrideProvider(ENV)
    .useValue({ ...loadEnv(), DEV_USER: devUser });
  // Sans boîte fournie, les mails partent dans le vide : aucun test n'a besoin d'un SMTP.
  const moduleRef = await builder
    .overrideProvider(MailService)
    .useValue(mailbox ?? new MailboxDeTest())
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  app.setGlobalPrefix('api');
  await app.init();
  return app;
}

/** Suffixe unique, pour que les données de test ne rencontrent jamais celles de la démo. */
export const unique = (): string => Math.random().toString(36).slice(2, 8).toUpperCase();
