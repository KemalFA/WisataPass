import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import { HoldParams, HoldQuantityBody } from './hold.schema';
import * as holdService from './hold.service';

export const createHold = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as HoldParams;
  const { quantity } = req.body as HoldQuantityBody;
  const hold = await holdService.createHold(id, quantity);

  res.status(201).json({
    success: true,
    message: 'Kuota berhasil dikunci',
    data: hold
  });
});

export const updateHold = asyncHandler(async (req: Request, res: Response) => {
  const { id, holdId } = req.params as unknown as HoldParams;
  const { quantity } = req.body as HoldQuantityBody;
  const hold = await holdService.updateHold(id, holdId, quantity);

  res.status(200).json({
    success: true,
    message: 'Jumlah kuota terkunci berhasil diperbarui',
    data: hold
  });
});

export const releaseHold = asyncHandler(async (req: Request, res: Response) => {
  const { id, holdId } = req.params as unknown as HoldParams;
  const hold = await holdService.releaseHold(id, holdId);

  res.status(200).json({
    success: true,
    message: 'Hold kuota dilepas dan kuota dikembalikan',
    data: hold
  });
});

export default {
  createHold,
  updateHold,
  releaseHold
};
