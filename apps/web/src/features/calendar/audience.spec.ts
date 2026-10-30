import { describe, expect, it } from 'vitest';
import {
  audienceOptionsForType,
  audienceValue,
  buildAudienceOptions,
  parseAudience,
  PROMOTION_AUDIENCE,
} from './audience';

const promotion = {
  name: 'BUT1',
  groups: [
    {
      id: 1,
      name: 'G1',
      subgroups: [
        { id: 11, name: 'G1A' },
        { id: 12, name: 'G1B' },
      ],
    },
    { id: 2, name: 'G2', subgroups: [{ id: 21, name: 'G2A' }] },
  ],
};

describe('audienceValue', () => {
  it('décrit la promotion entière sans groupe ni sous-groupe', () => {
    expect(audienceValue(null, null)).toBe(PROMOTION_AUDIENCE);
    expect(audienceValue(undefined, undefined)).toBe(PROMOTION_AUDIENCE);
  });

  it('décrit un groupe ou un sous-groupe', () => {
    expect(audienceValue(1, null)).toBe('group:1');
    expect(audienceValue(null, 12)).toBe('subgroup:12');
  });

  it('donne la priorité au sous-groupe', () => {
    expect(audienceValue(1, 12)).toBe('subgroup:12');
  });
});

describe('parseAudience', () => {
  it('retrouve les identifiants', () => {
    expect(parseAudience('group:3')).toEqual({ groupId: 3, subgroupId: null });
    expect(parseAudience('subgroup:12')).toEqual({ groupId: null, subgroupId: 12 });
    expect(parseAudience(PROMOTION_AUDIENCE)).toEqual({ groupId: null, subgroupId: null });
  });

  it('prend la promotion entière pour une valeur illisible', () => {
    expect(parseAudience('')).toEqual({ groupId: null, subgroupId: null });
    expect(parseAudience('group:abc')).toEqual({ groupId: null, subgroupId: null });
  });

  it('est l’inverse de audienceValue', () => {
    for (const [groupId, subgroupId] of [
      [null, null],
      [4, null],
      [null, 9],
    ] as const) {
      expect(parseAudience(audienceValue(groupId, subgroupId))).toEqual({ groupId, subgroupId });
    }
  });
});

describe('buildAudienceOptions', () => {
  it('commence par la promotion entière', () => {
    const [first] = buildAudienceOptions(promotion);
    expect(first).toEqual({ value: 'promotion', label: 'Promotion entière (BUT1)', group: null });
  });

  it('liste chaque groupe puis ses sous-groupes', () => {
    const options = buildAudienceOptions(promotion);
    expect(options.map((option) => option.value)).toEqual([
      'promotion',
      'group:1',
      'subgroup:11',
      'subgroup:12',
      'group:2',
      'subgroup:21',
    ]);
    expect(options.find((option) => option.value === 'group:1')?.label).toBe('Tout le groupe G1');
    expect(options.find((option) => option.value === 'subgroup:12')).toMatchObject({
      label: 'G1B',
      group: 'G1',
    });
  });

  it('propose seulement la promotion quand elle n’a pas de groupe', () => {
    expect(buildAudienceOptions({ name: 'BUT3', groups: [] })).toHaveLength(1);
  });
});

describe('audienceOptionsForType', () => {
  const options = buildAudienceOptions(promotion);
  const values = (type: string) => audienceOptionsForType(options, type).map((o) => o.value);

  it('ne propose que la promotion à un CM', () => {
    expect(values('CM')).toEqual([PROMOTION_AUDIENCE]);
  });

  it('ne propose que des groupes à un TD', () => {
    expect(values('TD')).toEqual(['group:1', 'group:2']);
  });

  it('ne propose que des sous-groupes à un TP', () => {
    expect(values('TP')).toEqual(['subgroup:11', 'subgroup:12', 'subgroup:21']);
  });

  it('propose tout à une SAE', () => {
    expect(values('SAE')).toEqual(options.map((o) => o.value));
  });
});
