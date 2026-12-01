import { describe, expect, it } from 'vitest';
import type { TimetableEntry } from '@unilim-edt/shared';
import { toLegacyEdtEvent } from '@/services/adapters';
import {
  NO_ACTION_REASON,
  NO_CARD_REASON,
  buildGenerationReport,
  type GenerationErrorItem,
  type ReportPermissions,
} from './generationReport';

const entry: TimetableEntry = {
  id: 40,
  weekId: 1,
  slotId: 12,
  teachingId: 2,
  teaching: { id: 2, title: 'Développement web', apogeeCode: 'R3.01' },
  courseType: 'TD',
  promotionId: 1,
  groupId: 4,
  subgroupId: null,
  group: { id: 4, name: 'G1' },
  subgroup: null,
  weekday: null,
  startTime: null,
  durationMinutes: 90,
  isNeutralized: false,
  isEvaluation: false,
  isExtraTimeIncluded: true,
  extraTimeMinutes: null,
  isAutonomous: false,
  isLocked: false,
  unplacedReason: 'Aucune salle libre.',
  postponement: null,
  isReplaced: false,
  rooms: [],
  teachers: [
    { id: 1, acronym: 'ABC', firstName: 'Anne', lastName: 'Bec' },
    { id: 2, acronym: 'DEF', firstName: 'Denis', lastName: 'Fer' },
  ],
};

const allowed: ReportPermissions = { canShowWaitingZone: true, canEdit: true, canPostpone: true };

const courseError = (
  slotId: number | null,
  reason = 'Aucune salle libre.',
): GenerationErrorItem => ({
  slotInfo: `[A2] R3.01 (G1)`,
  reason,
  course: { slotId, promoLabel: 'A2', courseCode: 'R3.01', group: 'G1', courseType: 'TD' },
});

describe('buildGenerationReport', () => {
  it('nomme le cours par son intitulé, son type, son groupe et ses enseignants', () => {
    const report = buildGenerationReport(
      { count: 1, items: [courseError(12)], placed: 30 },
      [toLegacyEdtEvent(entry)],
      allowed,
    );
    expect(report?.courseRows[0].label).toBe('[A2] Développement web · TD G1 · ABC, DEF');
    expect(report?.courseRows[0].reason).toBe('Aucune salle libre.');
    expect(report?.courseRows[0].event?.id).toBe(40);
  });

  it('ne cite pas d’enseignant pour un cours en autonomie', () => {
    const report = buildGenerationReport(
      { count: 1, items: [courseError(12)], placed: 1 },
      [toLegacyEdtEvent({ ...entry, isAutonomous: true })],
      allowed,
    );
    expect(report?.courseRows[0].label).toBe('[A2] Développement web · TD G1');
  });

  it('garde le texte de l’erreur et ne propose aucune action sans carte correspondante', () => {
    const report = buildGenerationReport(
      { count: 2, items: [courseError(99), courseError(null)], placed: 3 },
      [toLegacyEdtEvent(entry)],
      allowed,
    );
    for (const row of report?.courseRows ?? []) {
      expect(row.label).toBe('[A2] R3.01 (G1)');
      expect(row.event).toBeNull();
      expect(row.actions).toEqual([]);
      expect(row.unavailableReason).toBe(NO_CARD_REASON);
    }
  });

  it('propose les trois actions pour un cours en attente ordinaire', () => {
    const report = buildGenerationReport(
      { count: 1, items: [courseError(12)], placed: 3 },
      [toLegacyEdtEvent(entry)],
      allowed,
    );
    expect(report?.courseRows[0].actions).toEqual(['edit', 'show', 'postpone']);
    expect(report?.courseRows[0].unavailableReason).toBeNull();
  });

  it('ne propose ni modification ni report pour un cours reporté gelé', () => {
    const postponement = {
      role: 'REFERENCE' as const,
      entryId: 41,
      weekId: 2,
      weekName: 'S02',
      weekday: null,
      startTime: null,
      durationMinutes: 90,
    };
    const report = buildGenerationReport(
      { count: 1, items: [courseError(12)], placed: 3 },
      [toLegacyEdtEvent({ ...entry, postponement })],
      allowed,
    );
    expect(report?.courseRows[0].actions).toEqual(['show']);
  });

  it('suit ce que l’écran permet : sans zone d’attente, aucune action', () => {
    const event = toLegacyEdtEvent(entry);
    const onlyShow = buildGenerationReport(
      { count: 1, items: [courseError(12)], placed: 3 },
      [event],
      {
        canShowWaitingZone: true,
        canEdit: false,
        canPostpone: false,
      },
    );
    expect(onlyShow?.courseRows[0].actions).toEqual(['show']);

    const none = buildGenerationReport({ count: 1, items: [courseError(12)], placed: 3 }, [event], {
      canShowWaitingZone: false,
      canEdit: true,
      canPostpone: true,
    });
    expect(none?.courseRows[0].actions).toEqual([]);
    expect(none?.courseRows[0].unavailableReason).toBe(NO_ACTION_REASON);
  });

  it('sépare les erreurs générales des cours non placés', () => {
    const report = buildGenerationReport(
      {
        count: 2,
        items: [{ slotInfo: 'Promotion A3', reason: 'Données manquantes.' }, courseError(12)],
        placed: 10,
      },
      [toLegacyEdtEvent(entry)],
      allowed,
    );
    expect(report?.generalRows).toEqual([
      { key: 'general-0', label: 'Promotion A3', reason: 'Données manquantes.' },
    ]);
    expect(report?.courseRows).toHaveLength(1);
  });

  it('accorde le titre et les pastilles au singulier et au pluriel', () => {
    const one = buildGenerationReport(
      { count: 1, items: [courseError(12)], placed: 1 },
      [],
      allowed,
    );
    expect(one?.title).toBe('Génération : 1 cours non placé');
    expect(one?.placedBadge).toBe('1 placé');
    expect(one?.unplacedBadge).toBe('1 non placé');

    const many = buildGenerationReport(
      { count: 2, items: [courseError(12), courseError(13)], placed: 0 },
      [],
      allowed,
    );
    expect(many?.title).toBe('Génération : 2 cours non placés');
    expect(many?.placedBadge).toBe('0 placé');
    expect(many?.unplacedBadge).toBe('2 non placés');
  });

  it('titre par le nombre d’erreurs, sans pastille, quand la génération n’a pas abouti', () => {
    const report = buildGenerationReport(
      { count: 0, items: [{ slotInfo: 'Solveur absent', reason: 'Le solveur ne tourne pas.' }] },
      [],
      allowed,
    );
    expect(report?.title).toBe('Génération : 1 erreur');
    expect(report?.placedBadge).toBeNull();
    expect(report?.unplacedBadge).toBeNull();
    expect(report?.courseRows).toEqual([]);
  });

  it('ne donne aucun panneau sans erreur', () => {
    expect(buildGenerationReport({ count: 0, items: [], placed: 12 }, [], allowed)).toBeNull();
  });
});
