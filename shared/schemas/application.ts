import { z } from "zod";

export const statuses = [
  "Applied",
  "Interviewing",
  "Offered",
  "Rejected",
] as const;

export type ApplicationStatus = (typeof statuses)[number];

export const applicationSchema = z.object({
  company: z
    .string()
    .trim()
    .min(1, "Company is required")
    .max(150, "Company name is too long"),
  position: z
    .string()
    .trim()
    .min(1, "Position is required")
    .max(150, "Position is too long"),
  appliedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Applied Date is required"),
  status: z.enum(statuses),
});

export type Application = z.infer<typeof applicationSchema>;

export type ApplicationRecord = Application & {
  id: number;
};
