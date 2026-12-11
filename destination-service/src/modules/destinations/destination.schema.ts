import { z } from 'zod';

export const destinationIdParamSchema = z.object({
  id: z.string().uuid('id destinasi harus berupa UUID yang valid')
});

export const listDestinationsQuerySchema = z.object({
  isActive: z
    .enum(['true', 'false'], {
      errorMap: () => ({ message: 'isActive harus bernilai true atau false' })
    })
    .optional()
    .transform((value) => (value === undefined ? undefined : value === 'true')),
  search: z.string().trim().min(1).max(120).optional()
});

export const createDestinationSchema = z.object({
  name: z.string().trim().min(2, 'name minimal 2 karakter').max(150),
  location: z.string().trim().min(2, 'location minimal 2 karakter').max(150),
  description: z.string().trim().min(10, 'description minimal 10 karakter').max(2000),
  ticketPrice: z
    .number({ invalid_type_error: 'ticketPrice harus berupa angka' })
    .int('ticketPrice harus berupa bilangan bulat')
    .nonnegative('ticketPrice tidak boleh negatif'),
  dailyQuota: z
    .number({ invalid_type_error: 'dailyQuota harus berupa angka' })
    .int('dailyQuota harus berupa bilangan bulat')
    .positive('dailyQuota minimal 1'),
  isActive: z.boolean().optional()
});

export const updateDestinationSchema = createDestinationSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Minimal satu field harus diisi untuk melakukan update'
  });

export type DestinationIdParam = z.infer<typeof destinationIdParamSchema>;
export type ListDestinationsQuery = z.infer<typeof listDestinationsQuerySchema>;
export type CreateDestinationBody = z.infer<typeof createDestinationSchema>;
export type UpdateDestinationBody = z.infer<typeof updateDestinationSchema>;
