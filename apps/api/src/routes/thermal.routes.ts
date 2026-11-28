import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { ThermalCalibrationSchema } from '@truefresh/shared';
import { createThermalController } from '../controllers/thermal.controller.js';
import { requireOwnerRole } from '../middleware/authRbac.js';
import { validateBody } from '../middleware/validate.js';

export function createThermalRouter(db: DatabaseSync): Router {
  const router = Router();
  const ctrl = createThermalController(db);

  router.use(requireOwnerRole());

  router.get('/labels', ctrl.getLabels);
  router.put(
    '/calibration',
    validateBody(ThermalCalibrationSchema, 'Offset kalibrasi harus antara -15mm dan +15mm.'),
    ctrl.putCalibration,
  );

  return router;
}
