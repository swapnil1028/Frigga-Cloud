import { Router } from "express";
import { publicStatus, statusBadgeSvg } from "../controllers/publicController.js";
import { validate } from "../middleware/validate.js";
import { serviceParamsSchema } from "../validators/serviceValidators.js";

const router = Router();
router.get("/", publicStatus);
router.get("/:id/badge.svg", validate({ params: serviceParamsSchema }), statusBadgeSvg);
export default router;
