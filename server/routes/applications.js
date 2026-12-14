import { Router } from "express";
import {
  listApplications,
  createApplication,
  getStats,
  getApplication,
  updateApplication,
  updateStatus,
  deleteApplication,
} from "../controllers/applicationController.js";
import {
  createApplicationSchema,
  updateApplicationSchema,
  statusSchema,
} from "../validators/application.js";
import { validate } from "../validators/auth.js";
import protect from "../middleware/protect.js";

const router = Router();

router.use(protect);

router.get("/", listApplications);
router.post("/", validate(createApplicationSchema), createApplication);

// Registered before /:id so "stats" is not treated as an id
router.get("/stats", getStats);

router.get("/:id", getApplication);
router.patch("/:id", validate(updateApplicationSchema), updateApplication);
router.patch("/:id/status", validate(statusSchema), updateStatus);
router.delete("/:id", deleteApplication);

export default router;
