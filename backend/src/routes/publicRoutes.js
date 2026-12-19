import { Router } from "express";
import { publicStatus } from "../controllers/publicController.js";

const router = Router();
router.get("/", publicStatus);
export default router;
