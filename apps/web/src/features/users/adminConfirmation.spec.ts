import { describe, expect, it } from 'vitest';
import { needsAdminConfirmation } from './adminConfirmation';

describe('needsAdminConfirmation', () => {
  it('demande une confirmation quand on crée un administrateur', () => {
    expect(needsAdminConfirmation(false, 'ADMIN')).toBe(true);
  });

  it('ne demande rien pour un autre rôle à la création', () => {
    expect(needsAdminConfirmation(false, 'SUPERVISOR')).toBe(false);
    expect(needsAdminConfirmation(false, '')).toBe(false);
  });

  it('ne demande rien en modification', () => {
    expect(needsAdminConfirmation(true, 'ADMIN')).toBe(false);
  });
});
