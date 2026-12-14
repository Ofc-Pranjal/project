import { z } from "zod/v4";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(50),
  email: z.email("Please provide a valid email").transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
});

export const loginSchema = z.object({
  email: z.email("Please provide a valid email").transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1, "Password is required"),
});

/**
 * Express middleware that validates req.body against a zod schema (v4).
 * On failure throws ZodError → errorHandler maps it to 400 using error.issues.
 * On success replaces req.body with the parsed (transformed) value.
 */
export function validate(schema) {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req.body ?? {});
      req.body = parsed;
      next();
    } catch (err) {
      next(err);
    }
  };
}
