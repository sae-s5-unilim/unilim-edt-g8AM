import { describe, expect, it } from 'vitest';
import { roomParts } from './roomParts';

describe('roomParts', () => {
  it('garde une seule partie pour un cours à une salle', () => {
    expect(roomParts([{ name: 'R46' }], 'R46')).toEqual([{ roomLabel: 'R46', offset: 0, size: 1 }]);
  });

  it('garde une seule partie, avec le libellé de repli, pour un cours sans salle', () => {
    expect(roomParts([], 'N/A')).toEqual([{ roomLabel: 'N/A', offset: 0, size: 1 }]);
  });

  it('découpe un cours sur deux salles en deux moitiés, une par salle', () => {
    expect(roomParts([{ name: 'R46' }, { name: 'R50' }], 'R46, R50')).toEqual([
      { roomLabel: 'R46', offset: 0, size: 0.5 },
      { roomLabel: 'R50', offset: 0.5, size: 0.5 },
    ]);
  });
});
