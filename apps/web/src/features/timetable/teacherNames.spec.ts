import { describe, expect, it } from 'vitest';
import type { EdtEvent } from '@/types/models/edt';
import { teacherFullNames } from './teacherNames';

const eventWith = (...users: { acronym: string; firstname?: string; lastname?: string }[]) =>
  ({ teachers: users.map((user) => ({ user })) }) as unknown as EdtEvent;

describe('teacherFullNames', () => {
  it('donne le prénom et le nom plutôt que le trigramme', () => {
    const event = eventWith({ acronym: 'NM', firstname: 'Nicolas', lastname: 'Mérillou' });
    expect(teacherFullNames(event)).toBe('Nicolas Mérillou');
  });

  it('sépare plusieurs enseignants par une virgule', () => {
    const event = eventWith(
      { acronym: 'NM', firstname: 'Nicolas', lastname: 'Mérillou' },
      { acronym: 'JL', firstname: 'Jean', lastname: 'Leroux' },
    );
    expect(teacherFullNames(event)).toBe('Nicolas Mérillou, Jean Leroux');
  });

  it('retombe sur le trigramme quand le nom manque', () => {
    const event = eventWith({ acronym: 'NM', firstname: '', lastname: '' }, { acronym: 'JL' });
    expect(teacherFullNames(event)).toBe('NM, JL');
  });

  it('renvoie une chaîne vide pour un cours sans enseignant', () => {
    expect(teacherFullNames(eventWith())).toBe('');
  });

  it('indique un cours en autonomie', () => {
    const event = { ...eventWith(), is_autonomous: true };
    expect(teacherFullNames(event)).toBe('Cours en autonomie');
  });
});
