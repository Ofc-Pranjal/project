import jwt from "jsonwebtoken";
import User, { toSafeObject } from "../models/User.js";

const signToken = (user) =>
  jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });

// POST /api/auth/register
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const user = await User.create({ name, email, password });
    const token = signToken(user);
    res.status(201).json({ success: true, data: { user: toSafeObject(user), token } });
  } catch (err) {
    next(err); // duplicate key (11000) → 409 via errorHandler
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    // password is select:false, so opt in explicitly
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        error: { message: "Invalid email or password" },
      });
    }
    const token = signToken(user);
    res.status(200).json({ success: true, data: { user: toSafeObject(user), token } });
  } catch (err) {
    next(err);
  }
}

// GET /api/auth/me  (protected — req.user set by protect middleware)
export function getMe(req, res) {
  res.status(200).json({ success: true, data: { user: toSafeObject(req.user) } });
}
