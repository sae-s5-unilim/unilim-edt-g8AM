import { randomInt } from 'node:crypto';

/**
 * Mot de passe provisoire envoyé à la création d'un compte et à sa réinitialisation.
 *
 * Alphabet volontairement réduit : ni `O`/`0`, ni `l`/`1`/`I`, parce que ce mot de passe est
 * relu dans un mail puis recopié à la main. `randomInt` plutôt que `Math.random` : c'est un
 * secret, même provisoire.
 */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const LENGTH = 12;

export function generateTemporaryPassword(): string {
  let password = '';
  for (let i = 0; i < LENGTH; i += 1) {
    password += ALPHABET[randomInt(ALPHABET.length)];
  }
  return password;
}

/** Le mail lui-même. Le même texte sert à la création et à la réinitialisation, au titre près. */
export function temporaryPasswordMail(
  firstName: string,
  username: string,
  password: string,
  reason: 'création' | 'réinitialisation',
): { subject: string; text: string } {
  const opening =
    reason === 'création'
      ? 'Un compte vient de vous être créé sur le calendrier prévisionnel.'
      : 'Le mot de passe de votre compte du calendrier prévisionnel vient d’être réinitialisé.';
  return {
    subject:
      reason === 'création'
        ? 'Vos accès au calendrier prévisionnel'
        : 'Votre nouveau mot de passe provisoire',
    text: `Bonjour ${firstName},

${opening}

  Identifiant : ${username}
  Mot de passe provisoire : ${password}

Ce mot de passe ne sert qu’une fois : à la première connexion, il vous sera demandé de
choisir le vôtre. Si vous n’êtes pas à l’origine de cette demande, prévenez l’administrateur.
`,
  };
}
