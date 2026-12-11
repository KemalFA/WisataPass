import { Booking } from '@prisma/client';
import { destinationClient } from '../../clients/destination.client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../utils/appError';
import { generateBookingCode } from '../../utils/bookingCode';
import {
  CreateBookingBody,
  ListBookingsQuery,
  UpdateBookingBody
} from './booking.schema';

export interface CancelBookingResult {
  id: string;
  bookingCode: string;
  status: 'CANCELLED';
  releasedHoldId: string;
  updatedAt: Date;
}

export const listBookings = async (query: ListBookingsQuery): Promise<Booking[]> => {
  return prisma.booking.findMany({
    where: {
      ...(query.status ? { status: query.status } : {}),
      ...(query.destinationId ? { destinationId: query.destinationId } : {})
    },
    orderBy: { createdAt: 'desc' }
  });
};

export const getBookingById = async (id: string): Promise<Booking> => {
  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) {
    throw AppError.notFound('Booking tidak ditemukan');
  }
  return booking;
};

export const createBooking = async (input: CreateBookingBody): Promise<Booking> => {
  const destination = await destinationClient.getDestinationById(input.destinationId);

  if (!destination.isActive) {
    throw AppError.invalidState('Destinasi wisata sedang tidak aktif');
  }

  if (destination.availableQuota < input.quantity) {
    throw AppError.quotaExceeded(
      `Kuota tidak mencukupi. Tersedia: ${destination.availableQuota}, diminta: ${input.quantity}`
    );
  }

  const hold = await destinationClient.createHold(input.destinationId, input.quantity);

  try {
    return await prisma.booking.create({
      data: {
        bookingCode: generateBookingCode(),
        destinationId: destination.id,
        destinationName: destination.name,
        holdId: hold.id,
        visitorName: input.visitorName,
        visitorEmail: input.visitorEmail,
        visitDate: input.visitDate,
        quantity: input.quantity,
        unitPrice: destination.ticketPrice,
        totalPrice: input.quantity * destination.ticketPrice,
        status: 'CONFIRMED'
      }
    });
  } catch (dbError) {
    // Compensating rollback: kembalikan kuota di destination-service jika simpan booking gagal
    try {
      await destinationClient.releaseHold(destination.id, hold.id);
    } catch (rollbackError) {
      console.error('[booking-service] Gagal rollback hold:', rollbackError);
    }

    if (dbError instanceof AppError) {
      throw dbError;
    }

    throw AppError.internal('Booking gagal disimpan, kuota telah dikembalikan');
  }
};

export const updateBooking = async (
  id: string,
  input: UpdateBookingBody
): Promise<Booking> => {
  const existing = await getBookingById(id);

  if (existing.status === 'CANCELLED') {
    throw AppError.invalidState('Booking yang sudah dibatalkan tidak dapat diperbarui');
  }

  const nextQuantity = input.quantity ?? existing.quantity;

  if (input.quantity !== undefined && input.quantity !== existing.quantity) {
    await destinationClient.updateHold(
      existing.destinationId,
      existing.holdId,
      input.quantity
    );
  }

  return prisma.booking.update({
    where: { id },
    data: {
      ...(input.visitorName !== undefined ? { visitorName: input.visitorName } : {}),
      ...(input.visitorEmail !== undefined ? { visitorEmail: input.visitorEmail } : {}),
      ...(input.visitDate !== undefined ? { visitDate: input.visitDate } : {}),
      quantity: nextQuantity,
      totalPrice: nextQuantity * existing.unitPrice
    }
  });
};

export const cancelBooking = async (id: string): Promise<CancelBookingResult> => {
  const existing = await getBookingById(id);

  if (existing.status === 'CANCELLED') {
    throw AppError.invalidState('Booking sudah dibatalkan sebelumnya');
  }

  await destinationClient.releaseHold(existing.destinationId, existing.holdId);

  const cancelled = await prisma.booking.update({
    where: { id },
    data: { status: 'CANCELLED' }
  });

  return {
    id: cancelled.id,
    bookingCode: cancelled.bookingCode,
    status: 'CANCELLED',
    releasedHoldId: existing.holdId,
    updatedAt: cancelled.updatedAt
  };
};
