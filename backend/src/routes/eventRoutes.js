import { Router } from "express";
import { streamPublicEvents, streamUserEvents } from "../controllers/eventController.js";

const router = Router();

router.get("/", streamUserEvents);
router.get("/public", streamPublicEvents);

export default router;
