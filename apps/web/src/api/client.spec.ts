import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { useErrorMessage } from '@/composables/useErrorMessage';
import { api, errorMessage, rejectWithMessage } from './client';

/** Erreur telle qu'axios la produit quand l'API répond avec son format d'erreur. */
function erreurApi(body: unknown): AxiosError {
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    data: body,
    status: 409,
    statusText: 'Conflict',
    headers: {},
    config: { headers: new AxiosHeaders() },
  });
}

describe('errorMessage', () => {
  it('reprend le message de l’API', () => {
    const erreur = erreurApi({
      statusCode: 409,
      error: 'Conflict',
      message: 'Cet élément existe déjà',
    });
    expect(errorMessage(erreur)).toBe('Cet élément existe déjà');
  });

  it('ajoute le détail par champ des erreurs de validation', () => {
    const erreur = erreurApi({
      statusCode: 400,
      error: 'Bad Request',
      message: 'Données invalides',
      details: [{ path: 'name', message: 'obligatoire' }],
    });
    expect(errorMessage(erreur)).toBe('Données invalides (name : obligatoire)');
  });

  it('se rabat sur un message générique quand la réponse n’a pas le format attendu', () => {
    expect(errorMessage(new Error('réseau coupé'))).toBe('Une erreur inattendue est survenue.');
    expect(errorMessage(erreurApi('<html>502</html>'))).toBe('Une erreur inattendue est survenue.');
  });
});

describe('rejectWithMessage', () => {
  it('rejette une Error, pas une chaîne, et garde la cause', async () => {
    const origine = erreurApi({ statusCode: 409, error: 'Conflict', message: 'Salle déjà prise' });

    const rejet: unknown = await rejectWithMessage(origine).catch((e: unknown) => e);

    expect(rejet).toBeInstanceOf(Error);
    expect((rejet as Error).message).toBe('Salle déjà prise');
    expect((rejet as Error).cause).toBe(origine);
  });

  it('reste lisible par les écrans, qui passent l’erreur à setError', async () => {
    // Les services appellent `.catch(rejectWithMessage)`, puis les écrans font
    // `setError(error)`. Rejeter une Error au lieu d'une chaîne ne doit rien changer à ce que
    // la personne lit.
    const { errorMessage: affiche, setError } = useErrorMessage();
    const origine = erreurApi({ statusCode: 409, error: 'Conflict', message: 'Salle déjà prise' });

    await rejectWithMessage(origine).catch((e: unknown) => setError(e));

    expect(affiche.value).toBe('Salle déjà prise');
  });
});

describe('paramètres d’adresse', () => {
  it('répète la clé pour un tableau, sans crochets', () => {
    // L'API lit `?weekIds=1&weekIds=2`. Avec les crochets d'axios, elle répond 400 et l'export
    // CSV des heures dues échouait sans que rien ne le dise.
    const uri = api.getUri({ url: '/years/1/teacher-hours', params: { weekIds: [3, 4] } });
    expect(uri).toBe('/api/years/1/teacher-hours?weekIds=3&weekIds=4');
  });

  it('garde une valeur seule telle quelle', () => {
    const uri = api.getUri({ url: '/years/1/stats', params: { promotionId: 2 } });
    expect(uri).toBe('/api/years/1/stats?promotionId=2');
  });
});
