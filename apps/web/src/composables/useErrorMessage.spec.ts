import { describe, expect, it } from 'vitest';
import { MESSAGES } from '@/constants';
import { errorText, useErrorMessage } from './useErrorMessage';

describe('errorText', () => {
  it("rend une chaîne telle quelle et le message d'une Error, sans le préfixe « Error: »", () => {
    expect(errorText('Salle introuvable.')).toBe('Salle introuvable.');
    expect(errorText(new Error('Groupe introuvable.'))).toBe('Groupe introuvable.');
  });

  it('rend le message par défaut pour une erreur sans texte', () => {
    expect(errorText(undefined)).toBe(MESSAGES.DEFAULT_ERROR_MESSAGE);
    expect(errorText(new Error(''))).toBe(MESSAGES.DEFAULT_ERROR_MESSAGE);
    expect(errorText({ code: 500 }, 'Autre message')).toBe('Autre message');
  });
});

describe('useErrorMessage', () => {
  it("garde le texte de l'erreur et l'efface", () => {
    const { errorMessage, setError, resetError } = useErrorMessage();
    expect(setError(new Error('Refusé.'))).toBe('Refusé.');
    expect(errorMessage.value).toBe('Refusé.');
    resetError();
    expect(errorMessage.value).toBeUndefined();
  });
});
