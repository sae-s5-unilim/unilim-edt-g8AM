import { afterEach, describe, expect, it, vi } from 'vitest';
import { getDefaultVacationsForZone, getFrenchPublicHolidays } from './jours-feries-vacances';
import { OfficialCalendarClient, vacationsFromRecords } from './official-calendar.client';

const record = (overrides: Record<string, string | undefined> = {}) => ({
  description: 'Vacances de Noël',
  start_date: '2025-12-19T23:00:00+00:00',
  end_date: '2026-01-04T23:00:00+00:00',
  zones: 'Zone A',
  annee_scolaire: '2025-2026',
  ...overrides,
});

const response = (body: unknown, ok = true) =>
  Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

describe('vacationsFromRecords', () => {
  it('garde l’année scolaire et la zone demandées, une fois chaque période', () => {
    const vacations = vacationsFromRecords(
      [
        record(),
        record({ zones: 'zone a' }),
        record({ zones: 'Zone B' }),
        record({ annee_scolaire: '2024-2025' }),
        record({ description: 'Vacances d’Hiver', start_date: '2026-02-07' }),
      ],
      'Zone A',
      2025,
      2026,
    );
    expect(vacations).toEqual([
      { name: 'Vacances de Noël (Zone A)', startDate: '2025-12-19', endDate: '2026-01-04' },
      { name: 'Vacances d’Hiver (Zone A)', startDate: '2026-02-07', endDate: '2026-01-04' },
    ]);
  });

  it('écarte une ligne incomplète', () => {
    expect(
      vacationsFromRecords(
        [
          record({ description: undefined }),
          record({ end_date: undefined }),
          record({ zones: undefined }),
        ],
        'Zone A',
        2025,
        2026,
      ),
    ).toEqual([]);
  });
});

describe('OfficialCalendarClient', () => {
  const client = new OfficialCalendarClient();

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lit les jours fériés de calendrier.api.gouv.fr', async () => {
    const fetch = vi.fn().mockReturnValue(response({ '2026-01-01': 'Jour de l’an' }));
    vi.stubGlobal('fetch', fetch);
    expect(await client.publicHolidays(2026)).toEqual({ '2026-01-01': 'Jour de l’an' });
    expect(fetch).toHaveBeenCalledWith(
      'https://calendrier.api.gouv.fr/jours-feries/metropole/2026.json',
      expect.anything(),
    );
  });

  it('calcule les jours fériés quand la source répond une erreur ou ne répond pas', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(response({}, false)));
    expect(await client.publicHolidays(2026)).toEqual(getFrenchPublicHolidays(2026));
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('hors ligne')));
    expect(await client.publicHolidays(2026)).toEqual(getFrenchPublicHolidays(2026));
  });

  it('lit les vacances de data.education.gouv.fr', async () => {
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(response({ results: [record()] })));
    expect(await client.vacations('Zone A', 2025, 2026)).toEqual([
      { name: 'Vacances de Noël (Zone A)', startDate: '2025-12-19', endDate: '2026-01-04' },
    ]);
  });

  it('reprend le calendrier de la zone quand la source ne connaît pas l’année ou échoue', async () => {
    const fallback = getDefaultVacationsForZone('Zone C', 2025, 2026);
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(response({ results: [record()] })));
    expect(await client.vacations('Zone C', 2025, 2026)).toEqual(fallback);
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(response({})));
    expect(await client.vacations('Zone C', 2025, 2026)).toEqual(fallback);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('délai dépassé')));
    expect(await client.vacations('Zone C', 2025, 2026)).toEqual(fallback);
  });
});
