import { Router } from 'express';
import { ThermalCalibrationSchema } from '@truefresh/shared';
import type { ThermalController } from '../controllers/thermal.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { validateBody } from '../middleware/validate.js';

export function createThermalRouter(ctrl: ThermalController): Router {
  const router = Router();

  router.use(requireOwnerRole());

  router.get('/labels', ctrl.getLabels);
  router.put(
    '/calibration',
    validateBody(ThermalCalibrationSchema, 'Offset kalibrasi harus antara -15mm dan +15mm.'),
    ctrl.putCalibration,
  );

  return router;
}
