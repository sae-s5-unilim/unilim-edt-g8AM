import { z } from 'zod';

export const updateHoursOwedSchema = z.object({
  referenceHourType: z.enum(['CM', 'TD', 'TP']),
  cmCoefficient: z.number().min(0),
  tdCoefficient: z.number().min(0),
  tpCoefficient: z.number().min(0),
});

export type UpdateHoursOwed = z.infer<typeof updateHoursOwedSchema>;
