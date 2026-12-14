import { Router } from "express";
import { register, login, getMe } from "../controllers/authController.js";
import { validate, registerSchema, loginSchema } from "../validators/auth.js";
import protect from "../middleware/protect.js";

const router = Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.get("/me", protect, getMe);

export default router;
