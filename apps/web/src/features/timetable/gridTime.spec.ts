import { describe, expect, it } from 'vitest';
import type { EdtEvent } from '@/types/models/edt';
import {
  TOTAL_SLOTS,
  eventsOverlap,
  extractResourceCode,
  formatTime,
  isBlockedSlot,
  parseTimeToMinutes,
  shadeColor,
  slotTimeAt,
} from './gridTime';

describe('gridTime', () => {
  it('convertit les heures dans les deux sens', () => {
    expect(formatTime(8 * 60 + 30)).toBe('08:30');
    expect(parseTimeToMinutes('13:45:00')).toBe(13 * 60 + 45);
    expect(parseTimeToMinutes(undefined)).toBe(0);
  });

  it('donne la case sous le pointeur, bornée à la journée', () => {
    expect(TOTAL_SLOTS).toBe(24);
    expect(slotTimeAt(0, 20)).toBe('08:00');
    expect(slotTimeAt(45, 20)).toBe('09:00');
    expect(slotTimeAt(-30, 20)).toBe('08:00');
    expect(slotTimeAt(10_000, 20)).toBe('19:30');
  });

  it('ferme le samedi à 13 h et les autres jours à 19 h 30', () => {
    expect(isBlockedSlot('Samedi', '12:30')).toBe(false);
    expect(isBlockedSlot('Samedi', '13:00')).toBe(true);
    expect(isBlockedSlot('Lundi', '19:00')).toBe(false);
    expect(isBlockedSlot('Lundi', '19:30')).toBe(true);
  });

  it('repère deux cours qui se chevauchent', () => {
    const cours = (debut: string, fin: string) => ({ debut, fin }) as EdtEvent;
    expect(eventsOverlap(cours('08:00', '10:00'), cours('09:30', '11:00'))).toBe(true);
    expect(eventsOverlap(cours('08:00', '10:00'), cours('10:00', '11:00'))).toBe(false);
  });

  it('tire le code court de la ressource de son intitulé', () => {
    expect(extractResourceCode('R1.01 Initiation au développement')).toBe('R1.01');
    expect(extractResourceCode('SAÉ 1.02 Comparaison')).toBe('SAÉ 1.02');
    expect(extractResourceCode('PORT | Portfolio')).toBe('PORT');
    expect(extractResourceCode('')).toBe('N/A');
  });

  it('éclaircit et assombrit une couleur, bornée au noir et au blanc', () => {
    expect(shadeColor('#808080', 0)).toBe('#808080');
    expect(shadeColor('#ffffff', 20)).toBe('#ffffff');
    expect(shadeColor('#000000', -20)).toBe('#000000');
  });
});
