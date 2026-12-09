import { z } from "zod";

export const statuses = [
  "Applied",
  "Interviewing",
  "Offered",
  "Rejected",
] as const;

export const applicationSchema = z.object({
  company: z.string().trim().min(1, "Company is required"),
  position: z.string().trim().min(1, "Position is required"),
  appliedDate: z.string().min(1, "Applied Date is required"),
  status: z.enum(statuses),
});

export type Application = z.infer<typeof applicationSchema>;

export type ApplicationRecord = Application & {
  id: number;
};
