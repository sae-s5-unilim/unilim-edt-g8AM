import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

/**
 * Hachage des mots de passe avec scrypt, fourni par Node : pas de dépendance à installer, et
 * un algorithme conçu pour être lent à attaquer.
 *
 * Format stocké : `scrypt$<sel en base64>$<empreinte en base64>`. L'ancienne application
 * utilisait bcrypt, mais ses empreintes n'ont pas été reprises : le jeu de démo est reconstruit.
 */
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
const PREFIX = 'scrypt';

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `${PREFIX}$${salt.toString('base64')}$${key.toString('base64')}`;
}

/**
 * Vérifie un mot de passe. La comparaison est faite en temps constant : sa durée ne dépend pas
 * de l'endroit où les empreintes diffèrent.
 */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [prefix, saltPart, keyPart] = stored.split('$');
  if (prefix !== PREFIX || saltPart === undefined || keyPart === undefined) {
    return false;
  }

  const expected = Buffer.from(keyPart, 'base64');
  const actual = (await scryptAsync(
    password,
    Buffer.from(saltPart, 'base64'),
    expected.length,
  )) as Buffer;
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
