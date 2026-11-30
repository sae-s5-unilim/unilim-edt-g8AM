import { describe, expect, it } from 'vitest';
import {
  busyRoomsMessage,
  busySelectedIds,
  busyTeachersMessage,
  endTimeFor,
  roomBusyLabel,
  splitBusyRooms,
} from './busyTeachers';

describe('busySelectedIds', () => {
  it('garde les enseignants choisis qui sont occupés', () => {
    expect(busySelectedIds([1, 2, 3], [3, 9])).toEqual([3]);
  });

  it('ne dit rien quand aucun enseignant choisi n’est occupé', () => {
    expect(busySelectedIds([1, 2], [3, 9])).toEqual([]);
    expect(busySelectedIds([], [3])).toEqual([]);
    expect(busySelectedIds([1], [])).toEqual([]);
  });

  it('conserve l’ordre de la sélection', () => {
    expect(busySelectedIds([5, 2, 7], [7, 5])).toEqual([5, 7]);
  });
});

describe('busyTeachersMessage', () => {
  it('accorde le message au singulier', () => {
    expect(busyTeachersMessage(['Théron Albert'])).toBe(
      'Théron Albert est occupé à ce moment : retirez cet enseignant ou choisissez-en un autre.',
    );
  });

  it('accorde le message au pluriel', () => {
    expect(busyTeachersMessage(['Théron Albert', 'Berjon Anne'])).toBe(
      "Théron Albert, Berjon Anne sont occupés à ce moment : retirez ces enseignants ou choisissez-en d'autres.",
    );
  });

  it('reste vide sans enseignant', () => {
    expect(busyTeachersMessage([])).toBe('');
  });

  it('contient « enseignant », ce qui efface l’erreur quand on change la sélection', () => {
    expect(busyTeachersMessage(['A'])).toContain('enseignant');
  });
});

describe('busyRoomsMessage', () => {
  it('accorde le message au singulier', () => {
    expect(busyRoomsMessage(['101'])).toBe(
      '101 est occupée ou indisponible à ce moment : retirez cette salle ou choisissez-en une autre.',
    );
  });

  it('accorde le message au pluriel', () => {
    expect(busyRoomsMessage(['101', '102'])).toBe(
      "101, 102 sont occupées ou indisponibles à ce moment : retirez ces salles ou choisissez-en d'autres.",
    );
  });

  it('reste vide sans salle', () => {
    expect(busyRoomsMessage([])).toBe('');
  });

  it('contient « salle », ce qui efface l’erreur quand on change la sélection', () => {
    expect(busyRoomsMessage(['A'])).toContain('salle');
  });
});

describe('endTimeFor', () => {
  it('ajoute la durée en heures à l’heure de début', () => {
    expect(endTimeFor('08:00', 2)).toBe('10:00');
    expect(endTimeFor('13:30', 1.5)).toBe('15:00');
    expect(endTimeFor('08:00', 0.5)).toBe('08:30');
  });

  it('accepte une heure de début avec les secondes', () => {
    expect(endTimeFor('08:00:00', 2)).toBe('10:00');
  });

  it('ne dépasse jamais 23:59', () => {
    expect(endTimeFor('23:00', 3)).toBe('23:59');
  });
});

describe('roomBusyLabel', () => {
  it('dit à qui une salle occupée est prise', () => {
    expect(roomBusyLabel({ roomId: 1, kind: 'OCCUPIED', detail: 'G1, G2' })).toBe(
      'Occupée : G1, G2',
    );
  });

  it('dit le motif d’une salle indisponible', () => {
    expect(roomBusyLabel({ roomId: 1, kind: 'UNAVAILABLE', detail: 'Travaux' })).toBe(
      'Indisponible : Travaux',
    );
  });

  it('se contente du statut quand le détail est inconnu', () => {
    expect(roomBusyLabel({ roomId: 1, kind: 'OCCUPIED', detail: null })).toBe('Occupée');
    expect(roomBusyLabel({ roomId: 1, kind: 'UNAVAILABLE', detail: null })).toBe('Indisponible');
  });

  it('écrit « Occupée » sans statut connu', () => {
    expect(roomBusyLabel(undefined)).toBe('Occupée');
  });
});

describe('splitBusyRooms', () => {
  it('sépare les salles choisies selon leur cause, et ignore les autres', () => {
    const statuses = [
      { roomId: 1, kind: 'OCCUPIED' as const, detail: null },
      { roomId: 2, kind: 'UNAVAILABLE' as const, detail: 'Travaux' },
      { roomId: 3, kind: 'OCCUPIED' as const, detail: null },
    ];

    expect(splitBusyRooms([1, 2], statuses, (id) => `S${id}`)).toEqual({
      occupied: ['S1'],
      unavailable: ['S2'],
    });
  });
});
