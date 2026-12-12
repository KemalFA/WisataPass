import { Router } from 'express';
import { validate } from '../../middlewares/validate';
import * as bookingController from './booking.controller';
import {
  bookingIdParamSchema,
  createBookingSchema,
  listBookingsQuerySchema,
  updateBookingSchema
} from './booking.schema';

const router = Router();

router.get(
  '/',
  validate({ query: listBookingsQuerySchema }),
  bookingController.listBookings
);

router.get(
  '/:id',
  validate({ params: bookingIdParamSchema }),
  bookingController.getBooking
);

router.post(
  '/',
  validate({ body: createBookingSchema }),
  bookingController.createBooking
);

router.put(
  '/:id',
  validate({ params: bookingIdParamSchema, body: updateBookingSchema }),
  bookingController.updateBooking
);

router.delete(
  '/:id',
  validate({ params: bookingIdParamSchema }),
  bookingController.cancelBooking
);

export default router;
