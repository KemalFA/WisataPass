import { z } from 'zod';

export const holdDestinationParamSchema = z.object({
  id: z.string().uuid('id destinasi harus berupa UUID yang valid')
});

export const holdParamsSchema = z.object({
  id: z.string().uuid('id destinasi harus berupa UUID yang valid'),
  holdId: z.string().uuid('holdId harus berupa UUID yang valid')
});

export const holdQuantitySchema = z.object({
  quantity: z
    .number({ invalid_type_error: 'quantity harus berupa angka' })
    .int('quantity harus berupa bilangan bulat')
    .min(1, 'quantity minimal 1')
});

export type HoldParams = z.infer<typeof holdParamsSchema>;
export type HoldQuantityBody = z.infer<typeof holdQuantitySchema>;
