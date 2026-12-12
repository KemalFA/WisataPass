import { Request, Response } from 'express';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  BookingIdParam,
  CreateBookingBody,
  ListBookingsQuery,
  UpdateBookingBody
} from './booking.schema';
import * as bookingService from './booking.service';

export const listBookings = asyncHandler(async (req: Request, res: Response) => {
  const query = req.query as unknown as ListBookingsQuery;
  const bookings = await bookingService.listBookings(query);

  res.status(200).json({
    success: true,
    message: 'Daftar booking berhasil diambil',
    data: bookings
  });
});

export const getBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as BookingIdParam;
  const booking = await bookingService.getBookingById(id);

  res.status(200).json({
    success: true,
    message: 'Detail booking berhasil diambil',
    data: booking
  });
});

export const createBooking = asyncHandler(async (req: Request, res: Response) => {
  const body = req.body as CreateBookingBody;
  const booking = await bookingService.createBooking(body);

  res.status(201).json({
    success: true,
    message: 'Pemesanan tiket berhasil dikonfirmasi',
    data: booking
  });
});

export const updateBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as BookingIdParam;
  const body = req.body as UpdateBookingBody;
  const booking = await bookingService.updateBooking(id, body);

  res.status(200).json({
    success: true,
    message: 'Pemesanan tiket berhasil diperbarui',
    data: booking
  });
});

export const cancelBooking = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params as unknown as BookingIdParam;
  const result = await bookingService.cancelBooking(id);

  res.status(200).json({
    success: true,
    message: 'Pemesanan dibatalkan dan kuota wisata dikembalikan',
    data: result
  });
});

export default {
  listBookings,
  getBooking,
  createBooking,
  updateBooking,
  cancelBooking
};
