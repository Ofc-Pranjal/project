import { ZodError } from "zod/v4";

/**
 * Central error handler.
 * Maps known error types to consistent JSON:
 *   { success: false, error: { message } }
 * Success responses elsewhere use { success: true, data }.
 */
// eslint-disable-next-line no-unused-vars
export default function errorHandler(err, req, res, next) {
  let statusCode = 500;
  let message = "Internal server error";

  if (err instanceof ZodError) {
    statusCode = 400;
    message = err.issues.map((i) => i.message).join("; ");
    // Expose full issues for API consumers who want field details
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    // Mongo duplicate key
    statusCode = 409;
    const field = err.keyPattern
      ? Object.keys(err.keyPattern)[0]
      : "field";
    message = `A user with that ${field} already exists`;
  } else if (
    err.name === "JsonWebTokenError" ||
    err.name === "TokenExpiredError" ||
    err.name === "NotBeforeError"
  ) {
    statusCode = 401;
    message = err.name === "TokenExpiredError" ? "Token expired" : "Invalid token";
  } else if (err.name === "ValidationError" && err.errors) {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join("; ");
  } else if (err.statusCode && Number.isInteger(err.statusCode)) {
    statusCode = err.statusCode;
    message = err.message || message;
  }

  if (statusCode >= 500) console.error(err);

  const payload = {
    success: false,
    error: { message },
  };
  if (err instanceof ZodError) payload.error.issues = err.issues;

  res.status(statusCode).json(payload);
}
