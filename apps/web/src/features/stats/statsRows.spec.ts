import { describe, expect, it } from 'vitest';
import { themeColors } from '@/css/theme';
import {
  courseTypeColor,
  formatShare,
  sortByLabel,
  sortCourseTypes,
  statsKpis,
  statsTotal,
} from './statsRows';

describe('statistiques', () => {
  it('additionne et arrondit au dixième', () => {
    expect(
      statsTotal([
        { label: 'CM', total_hours: 10.25 },
        { label: 'TD', total_hours: 2 },
      ]),
    ).toBe(12.3);
  });

  it('écrit une part à la française, et rien quand le total est nul', () => {
    expect(formatShare(1, 8)).toBe('12,5 %');
    expect(formatShare(3, 0)).toBe('—');
  });

  it('calcule les indicateurs à partir des blocs déjà rendus par l’API', () => {
    const kpis = statsKpis(
      [
        { label: 'CM', total_hours: 30 },
        { label: 'TD', total_hours: 70 },
      ],
      [
        { label: 'Cours', total_hours: 90 },
        { label: 'Évaluation', total_hours: 10 },
      ],
    );
    expect(kpis).toEqual({ hours: 100, evaluationShare: '10 %' });
  });
});

describe('couleur d’un type de cours', () => {
  it('prend la couleur réglée dans l’application', () => {
    expect(courseTypeColor('TP', { TP: '#123456' })).toBe('#123456');
  });

  it('retombe sur la couleur du thème, comme l’emploi du temps', () => {
    expect(courseTypeColor('CM')).toBe(themeColors.course.cm);
    expect(courseTypeColor('TP', { CM: '#000000' })).toBe(themeColors.course.tp);
  });

  it('reconnaît « SAÉ » et la casse', () => {
    expect(courseTypeColor('SAÉ')).toBe(themeColors.course.sae);
    expect(courseTypeColor('td')).toBe(themeColors.course.td);
  });

  it('met un gris neutre sur un type inconnu', () => {
    expect(courseTypeColor('Autre')).toBe('#e5e7eb');
  });
});

describe('ordre fixe des lignes', () => {
  const rows = (labels: string[]) => labels.map((label) => ({ label, total_hours: 1 }));
  const labels = (list: { label: string }[]) => list.map((row) => row.label);

  it('range les types de cours en CM, TD, TP, SAÉ, quel que soit l’ordre reçu', () => {
    expect(labels(sortCourseTypes(rows(['TP', 'SAÉ', 'TD', 'CM'])))).toEqual([
      'CM',
      'TD',
      'TP',
      'SAÉ',
    ]);
    expect(labels(sortCourseTypes(rows(['TD', 'CM', 'TP'])))).toEqual(['CM', 'TD', 'TP']);
  });

  it('met un type inconnu après les autres', () => {
    expect(labels(sortCourseTypes(rows(['Autre', 'TD'])))).toEqual(['TD', 'Autre']);
  });

  it('range les promotions et les évaluations par libellé', () => {
    expect(labels(sortByLabel(rows(['BUT3', 'BUT1', 'BUT2'])))).toEqual(['BUT1', 'BUT2', 'BUT3']);
    expect(labels(sortByLabel(rows(['Évaluation', 'Cours'])))).toEqual(['Cours', 'Évaluation']);
  });
});
