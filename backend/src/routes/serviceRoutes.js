import { Router } from "express";
import {
  createService,
  deleteService,
  getChecks,
  getUptimeStats,
  getService,
  listServices,
  triggerCheck,
  updateService,
} from "../controllers/serviceController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  checksQuerySchema,
  uptimeQuerySchema,
  serviceBodySchema,
  serviceParamsSchema,
  serviceUpdateSchema,
} from "../validators/serviceValidators.js";

const router = Router();
router.use(requireAuth);

router.get("/", listServices);
router.post("/", validate({ body: serviceBodySchema }), createService);
router.get("/:id", validate({ params: serviceParamsSchema }), getService);
router.put(
  "/:id",
  validate({ params: serviceParamsSchema, body: serviceUpdateSchema }),
  updateService,
);
router.delete("/:id", validate({ params: serviceParamsSchema }), deleteService);
router.post("/:id/check", validate({ params: serviceParamsSchema }), triggerCheck);
router.get(
  "/:id/checks",
  validate({ params: serviceParamsSchema, query: checksQuerySchema }),
  getChecks,
);
router.get(
  "/:id/uptime",
  validate({ params: serviceParamsSchema, query: uptimeQuerySchema }),
  getUptimeStats,
);

export default router;
