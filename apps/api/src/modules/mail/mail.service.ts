import { Inject, Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { ENV } from '../../config/config.module';
import type { Env } from '../../config/env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/**
 * Envoi des mails.
 *
 * Sans `SMTP_HOST`, rien n'est envoyé : le mail est écrit dans les logs. C'est volontaire —
 * les tests et l'intégration continue tournent sans serveur de mail, et une installation qui
 * n'en a pas doit pouvoir créer des comptes quand même. Le mot de passe provisoire est alors
 * lisible dans les logs, ce qui est acceptable en développement et refusé en production
 * (voir le garde-fou du démarrage ci-dessous).
 *
 * En développement, Mailpit capte tout : `docker compose up -d mailpit`, http://127.0.0.1:8025.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;

  constructor(@Inject(ENV) private readonly env: Env) {
    if (env.SMTP_HOST === undefined) {
      this.transporter = null;
      // En production, des mots de passe provisoires dans les logs et aucun mail envoyé :
      // mieux vaut le dire fort que de le découvrir quand personne ne reçoit ses accès.
      const message = 'Aucun SMTP_HOST : les mails ne sont pas envoyés mais écrits dans les logs.';
      if (env.NODE_ENV === 'production') {
        this.logger.error(message);
      } else {
        this.logger.warn(message);
      }
      return;
    }
    this.transporter = createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      // Mailpit et les relais internes de l'IUT n'ont pas de certificat : pas de TLS imposé.
      secure: false,
    });
  }

  /** Envoie un mail. Lève si l'envoi échoue, pour que l'appelant puisse le dire à l'utilisateur. */
  async send(mail: Mail): Promise<void> {
    if (this.transporter === null) {
      this.logger.log(`Mail non envoyé (pas de SMTP) à ${mail.to} — ${mail.subject}\n${mail.text}`);
      return;
    }
    await this.transporter.sendMail({ from: this.env.MAIL_FROM, ...mail });
    this.logger.log(`Mail envoyé à ${mail.to} — ${mail.subject}`);
  }
}
