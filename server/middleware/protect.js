import jwt from "jsonwebtoken";
import User from "../models/User.js";

/**
 * Protect middleware: verifies `Authorization: Bearer <token>`,
 * attaches the user (without password) to req.user.
 * JWT errors are passed to next() — errorHandler maps them to 401.
 */
export default async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        error: { message: "Not authorized, no token" },
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findById(decoded.id).select("-password");
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { message: "User no longer exists" },
      });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
