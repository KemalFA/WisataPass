import { HoldStatus, Prisma } from '@prisma/client';
import prisma from '../../lib/prisma';
import { AppError } from '../../utils/appError';

export interface CreateHoldResult {
  id: string;
  destinationId: string;
  quantity: number;
  status: HoldStatus;
  remainingQuota: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateHoldResult {
  id: string;
  destinationId: string;
  previousQuantity: number;
  quantity: number;
  status: HoldStatus;
  remainingQuota: number;
  updatedAt: Date;
}

export interface ReleaseHoldResult {
  id: string;
  destinationId: string;
  releasedQuantity: number;
  status: HoldStatus;
  remainingQuota: number;
}

const findDestinationOrThrow = async (
  tx: Prisma.TransactionClient,
  destinationId: string
) => {
  const destination = await tx.destination.findUnique({
    where: { id: destinationId },
    select: { id: true, availableQuota: true, isActive: true }
  });

  if (!destination) {
    throw AppError.notFound(`Destinasi dengan id ${destinationId} tidak ditemukan`);
  }

  return destination;
};

/**
 * Mengunci kuota secara transaksional.
 *
 * `updateMany` dengan filter `availableQuota >= quantity` menjadi operasi
 * compare-and-set atomik di PostgreSQL sehingga dua request paralel tidak
 * dapat menyebabkan overbooking.
 */
export const createHold = async (
  destinationId: string,
  quantity: number
): Promise<CreateHoldResult> => {
  return prisma.$transaction(async (tx) => {
    const destination = await findDestinationOrThrow(tx, destinationId);

    if (!destination.isActive) {
      throw AppError.invalidState(
        `Destinasi ${destinationId} sedang tidak aktif dan tidak dapat menerima hold kuota`
      );
    }

    const decremented = await tx.destination.updateMany({
      where: {
        id: destinationId,
        isActive: true,
        availableQuota: { gte: quantity }
      },
      data: { availableQuota: { decrement: quantity } }
    });

    if (decremented.count === 0) {
      const latestDestination = await findDestinationOrThrow(tx, destinationId);

      if (!latestDestination.isActive) {
        throw AppError.invalidState(
          `Destinasi ${destinationId} sedang tidak aktif dan tidak dapat menerima hold kuota`
        );
      }

      throw AppError.quotaExceeded(
        `Kuota tidak mencukupi. Tersedia: ${latestDestination.availableQuota}, diminta: ${quantity}`
      );
    }

    const hold = await tx.quotaHold.create({
      data: {
        destinationId,
        quantity,
        status: 'ACTIVE'
      }
    });

    const updatedDestination = await tx.destination.findUniqueOrThrow({
      where: { id: destinationId },
      select: { availableQuota: true }
    });

    return {
      id: hold.id,
      destinationId: hold.destinationId,
      quantity: hold.quantity,
      status: hold.status,
      remainingQuota: updatedDestination.availableQuota,
      createdAt: hold.createdAt,
      updatedAt: hold.updatedAt
    };
  });
};

/**
 * Mengubah jumlah kuota yang dikunci berdasarkan selisih (delta).
 * Penambahan kuota memakai compare-and-set atomik agar tidak overbooking.
 */
export const updateHold = async (
  destinationId: string,
  holdId: string,
  quantity: number
): Promise<UpdateHoldResult> => {
  return prisma.$transaction(async (tx) => {
    const hold = await tx.quotaHold.findFirst({
      where: { id: holdId, destinationId }
    });

    if (!hold) {
      throw AppError.notFound(
        `Hold dengan id ${holdId} tidak ditemukan pada destinasi ${destinationId}`
      );
    }

    if (hold.status !== 'ACTIVE') {
      throw AppError.invalidState(
        `Hold dengan id ${holdId} sudah ${hold.status} dan tidak dapat diperbarui`
      );
    }

    await findDestinationOrThrow(tx, destinationId);

    const previousQuantity = hold.quantity;
    const delta = quantity - previousQuantity;

    if (delta > 0) {
      const decremented = await tx.destination.updateMany({
        where: {
          id: destinationId,
          availableQuota: { gte: delta }
        },
        data: { availableQuota: { decrement: delta } }
      });

      if (decremented.count === 0) {
        const latestDestination = await findDestinationOrThrow(tx, destinationId);
        throw AppError.quotaExceeded(
          `Kuota tidak mencukupi untuk penambahan ${delta}. Tersedia: ${latestDestination.availableQuota}`
        );
      }
    } else if (delta < 0) {
      await tx.destination.update({
        where: { id: destinationId },
        data: { availableQuota: { increment: Math.abs(delta) } }
      });
    }

    const updatedHold =
      delta === 0
        ? hold
        : await tx.quotaHold.update({
            where: { id: hold.id },
            data: { quantity }
          });

    const updatedDestination = await tx.destination.findUniqueOrThrow({
      where: { id: destinationId },
      select: { availableQuota: true }
    });

    return {
      id: updatedHold.id,
      destinationId: updatedHold.destinationId,
      previousQuantity,
      quantity: updatedHold.quantity,
      status: updatedHold.status,
      remainingQuota: updatedDestination.availableQuota,
      updatedAt: updatedHold.updatedAt
    };
  });
};

/**
 * Melepas hold dan mengembalikan kuota secara transaksional.
 * Status diubah dengan filter `status: ACTIVE` agar pelepasan tidak terjadi dua kali.
 */
export const releaseHold = async (
  destinationId: string,
  holdId: string
): Promise<ReleaseHoldResult> => {
  return prisma.$transaction(async (tx) => {
    const hold = await tx.quotaHold.findFirst({
      where: { id: holdId, destinationId }
    });

    if (!hold) {
      throw AppError.notFound(
        `Hold dengan id ${holdId} tidak ditemukan pada destinasi ${destinationId}`
      );
    }

    if (hold.status !== 'ACTIVE') {
      throw AppError.invalidState(
        `Hold dengan id ${holdId} sudah ${hold.status} dan tidak dapat dilepas kembali`
      );
    }

    const released = await tx.quotaHold.updateMany({
      where: { id: hold.id, destinationId, status: 'ACTIVE' },
      data: { status: 'RELEASED' }
    });

    if (released.count === 0) {
      throw AppError.invalidState(
        `Hold dengan id ${holdId} sudah tidak berstatus ACTIVE`
      );
    }

    const updatedDestination = await tx.destination.update({
      where: { id: destinationId },
      data: { availableQuota: { increment: hold.quantity } },
      select: { availableQuota: true }
    });

    return {
      id: hold.id,
      destinationId: hold.destinationId,
      releasedQuantity: hold.quantity,
      status: 'RELEASED',
      remainingQuota: updatedDestination.availableQuota
    };
  });
};

export default {
  createHold,
  updateHold,
  releaseHold
};
