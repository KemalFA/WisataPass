import { z } from 'zod';

const visitDateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const bookingIdParamSchema = z.object({
  id: z.string().uuid('ID booking harus berupa UUID yang valid')
});

export const listBookingsQuerySchema = z.object({
  status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
  destinationId: z
    .string()
    .uuid('destinationId harus berupa UUID yang valid')
    .optional()
});

export const createBookingSchema = z.object({
  destinationId: z.string().uuid('destinationId harus berupa UUID yang valid'),
  visitorName: z
    .string()
    .trim()
    .min(2, 'visitorName minimal 2 karakter')
    .max(120, 'visitorName maksimal 120 karakter'),
  visitorEmail: z.string().trim().email('Format visitorEmail tidak valid'),
  visitDate: z
    .string()
    .regex(visitDateRegex, 'Format visitDate harus YYYY-MM-DD'),
  quantity: z
    .number({ invalid_type_error: 'quantity harus berupa angka' })
    .int('quantity harus berupa bilangan bulat')
    .min(1, 'quantity minimal 1 tiket')
    .max(50, 'quantity maksimal 50 tiket per pemesanan')
});

export const updateBookingSchema = z
  .object({
    visitorName: z
      .string()
      .trim()
      .min(2, 'visitorName minimal 2 karakter')
      .max(120, 'visitorName maksimal 120 karakter')
      .optional(),
    visitorEmail: z
      .string()
      .trim()
      .email('Format visitorEmail tidak valid')
      .optional(),
    visitDate: z
      .string()
      .regex(visitDateRegex, 'Format visitDate harus YYYY-MM-DD')
      .optional(),
    quantity: z
      .number({ invalid_type_error: 'quantity harus berupa angka' })
      .int('quantity harus berupa bilangan bulat')
      .min(1, 'quantity minimal 1 tiket')
      .max(50, 'quantity maksimal 50 tiket per pemesanan')
      .optional()
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Minimal satu field harus diisi untuk memperbarui booking'
  });

export type BookingIdParam = z.infer<typeof bookingIdParamSchema>;
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;
export type CreateBookingBody = z.infer<typeof createBookingSchema>;
export type UpdateBookingBody = z.infer<typeof updateBookingSchema>;
