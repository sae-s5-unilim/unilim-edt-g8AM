import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';

/**
 * Session déposée dans un cookie signé.
 *
 * Le cookie contient l'identifiant de l'utilisateur, la date d'expiration et une signature.
 * Rien n'est stocké côté serveur : une session ne peut donc pas être révoquée avant son
 * échéance, ce qui convient tant qu'on ne demande pas de déconnexion à distance.
 *
 * `httpOnly` : le cookie n'est pas lisible en JavaScript. `sameSite: lax` : il n'est pas envoyé
 * depuis un autre site, ce qui écarte les requêtes forgées.
 */
export const SESSION_COOKIE = 'edt_session';

/** Durée d'une session : une journée de travail. */
export const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

const sign = (payload: string, secret: string): string =>
  createHmac('sha256', secret).update(payload).digest('base64url');

export function createSessionValue(userId: number, secret: string, now = Date.now()): string {
  const payload = `${userId}.${now + SESSION_DURATION_MS}`;
  return `${payload}.${sign(payload, secret)}`;
}

/** Renvoie l'identifiant de l'utilisateur, ou null si le cookie est absent, faux ou périmé. */
export function readSessionValue(
  value: string | undefined,
  secret: string,
  now = Date.now(),
): number | null {
  if (value === undefined) {
    return null;
  }
  const [userIdPart, expiresPart, signature] = value.split('.');
  if (userIdPart === undefined || expiresPart === undefined || signature === undefined) {
    return null;
  }

  const expected = Buffer.from(sign(`${userIdPart}.${expiresPart}`, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  const expiresAt = Number(expiresPart);
  const userId = Number(userIdPart);
  if (!Number.isInteger(userId) || !Number.isFinite(expiresAt) || expiresAt <= now) {
    return null;
  }
  return userId;
}

/** Lit un cookie dans l'en-tête `Cookie`, sans dépendance supplémentaire. */
export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (header === undefined) {
    return undefined;
  }
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) {
      continue;
    }
    if (part.slice(0, separator).trim() === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return undefined;
}

const cookieAttributes = (secure: boolean, maxAgeSeconds: number): string =>
  [
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
    `Max-Age=${maxAgeSeconds}`,
  ].join('; ');

export function setSessionCookie(response: Response, value: string, secure: boolean): void {
  response.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(value)}; ${cookieAttributes(
      secure,
      SESSION_DURATION_MS / 1000,
    )}`,
  );
}

export function clearSessionCookie(response: Response, secure: boolean): void {
  response.setHeader('Set-Cookie', `${SESSION_COOKIE}=; ${cookieAttributes(secure, 0)}`);
}
