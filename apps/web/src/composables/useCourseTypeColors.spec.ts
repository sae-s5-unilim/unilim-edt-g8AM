import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { themeColors } from '@/css/theme';
import { getSlotTypes } from '@/services/displayService';
import {
  courseBackground,
  courseColorKey,
  mixWithWhite,
  resetCourseTypeColors,
  useCourseTypeColors,
} from './useCourseTypeColors';

vi.mock('@/services/displayService', () => ({ getSlotTypes: vi.fn() }));

const flushPromises = () => new Promise((resolve) => setTimeout(resolve, 0));

const slotType = (acronym: 'CM' | 'TD' | 'TP', color: string) => ({
  id: 1,
  name: acronym,
  acronym,
  color,
  order: 1,
  courseType: acronym,
});

describe('courseColorKey', () => {
  it('prend le type du cours, CM par défaut', () => {
    expect(courseColorKey('TD', 'R1.02 Développement web')).toBe('TD');
    expect(courseColorKey(null)).toBe('CM');
  });

  it('reconnaît une SAÉ à son intitulé, quel que soit son type', () => {
    expect(courseColorKey('TD', 'SAE 1.01 Implémentation')).toBe('SAE');
    expect(courseColorKey('TP', 'Projet SAÉ 1.02')).toBe('SAE');
  });
});

describe('courseBackground', () => {
  it('donne la couleur du type, puis celle du thème, puis un gris', () => {
    expect(courseBackground({ TD: '#123456' }, 'TD')).toBe('#123456');
    expect(courseBackground({}, 'SAE')).toBe(themeColors.course.sae);
    expect(courseBackground({}, 'AUTRE')).toBe('#e5e7eb');
  });

  it('remplace la couleur du type par celle des évaluations', () => {
    expect(courseBackground({ TD: '#123456' }, 'TD', true)).toBe(themeColors.course.evaluation);
  });
});

describe('mixWithWhite', () => {
  it('éclaircit une couleur vers le blanc', () => {
    expect(mixWithWhite('#000000', 0)).toBe('#000000');
    expect(mixWithWhite('#000000', 1)).toBe('#ffffff');
    expect(mixWithWhite('#ffbbb4', 0.5)).toBe('#ffddda');
  });
});

describe('useCourseTypeColors', () => {
  beforeEach(() => {
    resetCourseTypeColors();
    vi.mocked(getSlotTypes).mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it("prend les couleurs de l'API et garde celle du thème pour la SAÉ", async () => {
    vi.mocked(getSlotTypes).mockResolvedValue([slotType('CM', '#111111')]);

    const { colors } = useCourseTypeColors();
    await flushPromises();

    expect(colors.value.CM).toBe('#111111');
    expect(colors.value.TD).toBe(themeColors.course.td);
    expect(colors.value.SAE).toBe(themeColors.course.sae);
  });

  it('ne demande les couleurs qu’une fois pour plusieurs écrans', async () => {
    vi.mocked(getSlotTypes).mockResolvedValue([]);

    useCourseTypeColors();
    useCourseTypeColors();
    await flushPromises();

    expect(getSlotTypes).toHaveBeenCalledTimes(1);
  });

  it("garde le thème si l'API ne répond pas, et redemande la fois suivante", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.mocked(getSlotTypes).mockRejectedValueOnce(new Error('réseau')).mockResolvedValue([]);

    const { colors } = useCourseTypeColors();
    await flushPromises();
    expect(colors.value.CM).toBe(themeColors.course.cm);

    useCourseTypeColors();
    await flushPromises();
    expect(getSlotTypes).toHaveBeenCalledTimes(2);
  });
});
