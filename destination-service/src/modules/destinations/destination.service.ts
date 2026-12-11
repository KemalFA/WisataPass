import { Destination, Prisma } from '@prisma/client';
import prisma from '../../lib/prisma';
import { AppError } from '../../utils/appError';
import {
  CreateDestinationBody,
  ListDestinationsQuery,
  UpdateDestinationBody
} from './destination.schema';

export interface DestinationDeletionResult {
  id: string;
}

const buildListWhere = (query: ListDestinationsQuery): Prisma.DestinationWhereInput => {
  const where: Prisma.DestinationWhereInput = {};

  if (query.isActive !== undefined) {
    where.isActive = query.isActive;
  }

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { location: { contains: query.search, mode: 'insensitive' } }
    ];
  }

  return where;
};

export const listDestinations = async (
  query: ListDestinationsQuery
): Promise<Destination[]> => {
  return prisma.destination.findMany({
    where: buildListWhere(query),
    orderBy: { createdAt: 'asc' }
  });
};

export const getDestinationById = async (id: string): Promise<Destination> => {
  const destination = await prisma.destination.findUnique({ where: { id } });

  if (!destination) {
    throw AppError.notFound(`Destinasi dengan id ${id} tidak ditemukan`);
  }

  return destination;
};

export const createDestination = async (
  payload: CreateDestinationBody
): Promise<Destination> => {
  return prisma.destination.create({
    data: {
      name: payload.name,
      location: payload.location,
      description: payload.description,
      ticketPrice: payload.ticketPrice,
      dailyQuota: payload.dailyQuota,
      availableQuota: payload.dailyQuota,
      isActive: payload.isActive ?? true
    }
  });
};

export const updateDestination = async (
  id: string,
  payload: UpdateDestinationBody
): Promise<Destination> => {
  return prisma.$transaction(async (tx) => {
    const destination = await tx.destination.findUnique({ where: { id } });

    if (!destination) {
      throw AppError.notFound(`Destinasi dengan id ${id} tidak ditemukan`);
    }

    const data: Prisma.DestinationUpdateInput = {
      name: payload.name,
      location: payload.location,
      description: payload.description,
      ticketPrice: payload.ticketPrice,
      isActive: payload.isActive
    };

    if (payload.dailyQuota !== undefined) {
      const activeHoldAggregate = await tx.quotaHold.aggregate({
        where: { destinationId: id, status: 'ACTIVE' },
        _sum: { quantity: true }
      });

      const activeHeldQuantity = activeHoldAggregate._sum.quantity ?? 0;

      if (payload.dailyQuota < activeHeldQuantity) {
        throw AppError.quotaExceeded(
          `dailyQuota baru (${payload.dailyQuota}) lebih kecil dari total kuota yang sedang di-hold (${activeHeldQuantity})`
        );
      }

      data.dailyQuota = payload.dailyQuota;
      data.availableQuota = payload.dailyQuota - activeHeldQuantity;
    }

    return tx.destination.update({ where: { id }, data });
  });
};

export const deleteDestination = async (id: string): Promise<DestinationDeletionResult> => {
  return prisma.$transaction(async (tx) => {
    const destination = await tx.destination.findUnique({
      where: { id },
      select: { id: true }
    });

    if (!destination) {
      throw AppError.notFound(`Destinasi dengan id ${id} tidak ditemukan`);
    }

    const activeHoldCount = await tx.quotaHold.count({
      where: { destinationId: id, status: 'ACTIVE' }
    });

    if (activeHoldCount > 0) {
      throw AppError.invalidState(
        `Destinasi masih memiliki ${activeHoldCount} hold berstatus ACTIVE dan tidak dapat dihapus`
      );
    }

    // Riwayat hold yang sudah RELEASED dihapus lebih dulu agar foreign key
    // onDelete: Restrict tidak menghalangi penghapusan destinasi.
    await tx.quotaHold.deleteMany({ where: { destinationId: id } });
    await tx.destination.delete({ where: { id } });

    return { id };
  });
};

export default {
  listDestinations,
  getDestinationById,
  createDestination,
  updateDestination,
  deleteDestination
};
