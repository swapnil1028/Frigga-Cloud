import { Router } from "express";
import {
  createChannel,
  deleteChannel,
  listChannels,
  testChannel,
  updateChannel,
} from "../controllers/channelController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  channelBodySchema,
  channelParamsSchema,
  channelUpdateSchema,
} from "../validators/channelValidators.js";

const router = Router();
router.use(requireAuth);

router.get("/", listChannels);
router.post("/", validate({ body: channelBodySchema }), createChannel);
router.patch(
  "/:id",
  validate({ params: channelParamsSchema, body: channelUpdateSchema }),
  updateChannel,
);
router.delete("/:id", validate({ params: channelParamsSchema }), deleteChannel);
router.post("/:id/test", validate({ params: channelParamsSchema }), testChannel);

export default router;
