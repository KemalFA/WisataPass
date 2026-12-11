import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import * as destinationService from './destination.service';
import {
  CreateDestinationBody,
  DestinationIdParam,
  ListDestinationsQuery,
  UpdateDestinationBody
} from './destination.schema';

export const listDestinations = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListDestinationsQuery;
  const destinations = await destinationService.listDestinations(query);

  res.status(200).json({
    success: true,
    message: 'Daftar destinasi berhasil diambil',
    data: destinations
  });
});

export const getDestination = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as DestinationIdParam;
  const destination = await destinationService.getDestinationById(id);

  res.status(200).json({
    success: true,
    message: 'Detail destinasi berhasil diambil',
    data: destination
  });
});

export const createDestination = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as CreateDestinationBody;
  const destination = await destinationService.createDestination(body);

  res.status(201).json({
    success: true,
    message: 'Destinasi berhasil dibuat',
    data: destination
  });
});

export const updateDestination = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as DestinationIdParam;
  const body = req.body as UpdateDestinationBody;
  const destination = await destinationService.updateDestination(id, body);

  res.status(200).json({
    success: true,
    message: 'Destinasi berhasil diperbarui',
    data: destination
  });
});

export const deleteDestination = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as DestinationIdParam;
  const result = await destinationService.deleteDestination(id);

  res.status(200).json({
    success: true,
    message: 'Destinasi berhasil dihapus',
    data: result
  });
});

export default {
  listDestinations,
  getDestination,
  createDestination,
  updateDestination,
  deleteDestination
};
