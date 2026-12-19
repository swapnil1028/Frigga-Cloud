import { Router } from "express";
import {
  addIncidentNote,
  assignIncident,
  getIncident,
  listIncidents,
  updateIncidentStatus,
} from "../controllers/incidentController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  incidentAssignSchema,
  incidentNoteSchema,
  incidentParamsSchema,
  incidentQuerySchema,
  incidentStatusSchema,
} from "../validators/incidentValidators.js";

const router = Router();
router.use(requireAuth);

router.get("/", validate({ query: incidentQuerySchema }), listIncidents);
router.get("/:id", validate({ params: incidentParamsSchema }), getIncident);
router.patch(
  "/:id/status",
  validate({ params: incidentParamsSchema, body: incidentStatusSchema }),
  updateIncidentStatus,
);
router.patch(
  "/:id/assign",
  validate({ params: incidentParamsSchema, body: incidentAssignSchema }),
  assignIncident,
);
router.post(
  "/:id/notes",
  validate({ params: incidentParamsSchema, body: incidentNoteSchema }),
  addIncidentNote,
);

export default router;
