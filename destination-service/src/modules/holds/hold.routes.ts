import { Router } from 'express';
import { validate } from '../../middlewares/validate';
import * as holdController from './hold.controller';
import { holdDestinationParamSchema, holdParamsSchema, holdQuantitySchema } from './hold.schema';

// mergeParams: true agar :id dari mount path /api/destinations/:id/holds terbaca.
const router = Router({ mergeParams: true });

router.post(
  '/',
  validate({ params: holdDestinationParamSchema, body: holdQuantitySchema }),
  holdController.createHold
);

router.put(
  '/:holdId',
  validate({ params: holdParamsSchema, body: holdQuantitySchema }),
  holdController.updateHold
);

router.delete(
  '/:holdId',
  validate({ params: holdParamsSchema }),
  holdController.releaseHold
);

export default router;
