/**
 * Contrat de l'API pour la connexion.
 *
 * Deux mots de passe cohabitent, comme dans l'ancienne application : celui posé à la création
 * du compte (provisoire) et celui que la personne choisit à sa première connexion (personnel).
 * Tant que le mot de passe personnel n'est pas choisi, l'application le réclame.
 */
import { z } from 'zod';
import type { Role } from './common.js';

/** Longueur minimale d'un mot de passe personnel, reprise de l'ancienne application. */
export const PASSWORD_MIN_LENGTH = 8;

export const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});
export type Login = z.infer<typeof loginSchema>;

export const personalPasswordSchema = z
  .object({
    password: z.string().min(PASSWORD_MIN_LENGTH),
    confirmation: z.string(),
  })
  .refine((value) => value.password === value.confirmation, {
    message: 'Les deux mots de passe ne correspondent pas.',
    path: ['confirmation'],
  });
export type PersonalPassword = z.infer<typeof personalPasswordSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1),
    password: z.string().min(PASSWORD_MIN_LENGTH),
    confirmation: z.string(),
  })
  .refine((value) => value.password === value.confirmation, {
    message: 'Les deux mots de passe ne correspondent pas.',
    path: ['confirmation'],
  });
export type ChangePassword = z.infer<typeof changePasswordSchema>;

export interface AuthenticatedUser {
  id: number;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  acronym: string;
  role: Role;
  /**
   * true tant que la personne n'a pas choisi son mot de passe personnel : l'application doit
   * l'y amener avant toute autre chose.
   */
  mustChoosePassword: boolean;
}
