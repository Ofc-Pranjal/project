import { z } from "zod/v4";
import {
  APPLICATION_TYPES,
  APPLICATION_STATUSES,
} from "../models/Application.js";

const emptyToUndefined = (v) =>
  v === "" || v === null ? undefined : v;

const optionalTrimmedString = (max) =>
  z.preprocess(
    emptyToUndefined,
    z.string().trim().max(max).optional()
  );

const optionalDate = z.preprocess(
  emptyToUndefined,
  z.coerce.date().optional()
);

const optionalUrl = z.preprocess(
  emptyToUndefined,
  z.url("Please provide a valid URL").optional()
);

const optionalSalary = z.preprocess(
  emptyToUndefined,
  z.coerce.number().min(0, "Salary cannot be negative").optional()
);

const baseFields = {
  company: z.string().trim().min(1, "Company is required").max(100),
  role: z.string().trim().min(1, "Role is required").max(100),
  type: z.enum(APPLICATION_TYPES).optional(),
  location: optionalTrimmedString(100),
  source: optionalTrimmedString(100),
  jobUrl: optionalUrl,
  salary: optionalSalary,
  status: z.enum(APPLICATION_STATUSES).optional(),
  appliedDate: optionalDate,
  followUpDate: optionalDate,
  notes: z.preprocess(
    emptyToUndefined,
    z.string().trim().max(2000).optional()
  ),
};

export const createApplicationSchema = z.object(baseFields);

export const updateApplicationSchema = z
  .object({
    ...baseFields,
    company: baseFields.company.optional(),
    role: baseFields.role.optional(),
  })
  .partial();

export const statusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES, { message: "Invalid status" }),
});

// Re-exported so controllers/routes don't need to import the model for enums
export { APPLICATION_TYPES, APPLICATION_STATUSES };
