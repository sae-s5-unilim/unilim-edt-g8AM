import { NotImplementedException } from '@nestjs/common';

/** Axes du pivot, pour dire qui doit implémenter une route encore vide. */
export type PivotAxis = 'Auth et utilisateurs' | 'Référentiels' | 'Calendrier et EDT' | 'Solveur';

/**
 * Route déclarée (URL, validation, rôle) mais pas encore écrite : répond 501 en indiquant
 * l'axe responsable. Chercher « toImplement( » dans le code liste tout ce qui reste à faire.
 */
export function toImplement(axis: PivotAxis): never {
  throw new NotImplementedException(`À implémenter (axe « ${axis} »)`);
}
