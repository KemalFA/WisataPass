import { Router } from 'express';
import { validate } from '../../middlewares/validate';
import * as destinationController from './destination.controller';
import {
  createDestinationSchema,
  destinationIdParamSchema,
  listDestinationsQuerySchema,
  updateDestinationSchema
} from './destination.schema';

const router = Router();

router.get(
  '/',
  validate({ query: listDestinationsQuerySchema }),
  destinationController.listDestinations
);

router.get(
  '/:id',
  validate({ params: destinationIdParamSchema }),
  destinationController.getDestination
);

router.post(
  '/',
  validate({ body: createDestinationSchema }),
  destinationController.createDestination
);

router.put(
  '/:id',
  validate({ params: destinationIdParamSchema, body: updateDestinationSchema }),
  destinationController.updateDestination
);

router.delete(
  '/:id',
  validate({ params: destinationIdParamSchema }),
  destinationController.deleteDestination
);

export default router;
