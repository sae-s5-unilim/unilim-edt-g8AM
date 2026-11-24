import { describe, expect, it } from 'vitest';
import { roomListDetail } from '@/features/rooms/roomListDetail';
import { teacherListDetail } from '@/features/teachers/teacherListDetail';
import { teachingListDetail } from './teachingListDetail';

describe('lignes de détail des listes', () => {
  it('enseignant : acronyme et statut', () => {
    expect(
      teacherListDetail({ acronym: 'JL', category: { id: 1, name: 'Enseignant', dueHours: 396 } }),
    ).toBe('JL · Enseignant');
    expect(teacherListDetail({ acronym: 'AB', category: null })).toBe('AB · Catégorie non définie');
  });

  it('salle : places, et postes seulement s’il y en a', () => {
    expect(roomListDetail({ seat_capacity: 30, computer_capacity: 14 })).toBe(
      '30 places · 14 postes',
    );
    expect(roomListDetail({ seat_capacity: 1, computer_capacity: 0 })).toBe('1 place');
  });

  it('enseignement : volumes non nuls, à la française', () => {
    expect(teachingListDetail({ initial_cm: 10, initial_td: 0, initial_tp: 1.5 })).toBe(
      'CM 10 h · TP 1,5 h',
    );
    expect(teachingListDetail({})).toBe('Aucun volume saisi');
  });
});
