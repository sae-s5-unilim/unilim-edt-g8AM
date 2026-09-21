import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  const pipe = new ZodValidationPipe(z.object({ name: z.string().min(1) }));

  it('renvoie la donnée validée', () => {
    expect(pipe.transform({ name: 'B104' })).toEqual({ name: 'B104' });
  });

  it('refuse une donnée invalide avec le détail du champ', () => {
    try {
      pipe.transform({ name: '' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse() as {
        details: { path: string }[];
      };
      expect(response.details[0]?.path).toBe('name');
    }
  });
});
