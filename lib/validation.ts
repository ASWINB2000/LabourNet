import { z } from "zod";
import { EMBEDDING_LENGTH } from "./face/constants";
import { trades } from "./trades";

const tradeSlugs = trades.map((t) => t.slug) as [string, ...string[]];

export const tradeSlugSchema = z.enum(tradeSlugs);

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);

export const siteInputSchema = z.object({
  name: z.string().trim().min(2, "Give the site a name.").max(120),
  area: z.string().trim().max(80).optional(),
  address: z.string().trim().min(3, "Add an address.").max(300),
  lat,
  lng,
  radiusM: z.number().int().min(50).max(1000).default(200),
});
export type SiteInput = z.infer<typeof siteInputSchema>;

export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "That GSTIN does not look right. It has 15 characters, e.g. 32AAACC1206D1ZM.");

export const companyInputSchema = z.object({
  ownerName: z.string().trim().min(2, "Enter your name.").max(80),
  name: z.string().trim().min(2, "Enter the company name.").max(120),
  gstin: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), gstinSchema.optional()),
  site: siteInputSchema,
});
export type CompanyInput = z.infer<typeof companyInputSchema>;

export const teamInputSchema = z.object({
  leadName: z.string().trim().min(2, "Enter your name.").max(80),
  name: z.string().trim().min(2, "Enter a team name.").max(100),
  trades: z.array(tradeSlugSchema).min(1, "Pick at least one trade.").max(9),
  baseLat: lat,
  baseLng: lng,
  baseArea: z.string().trim().max(80).optional(),
  crewSize: z.number().int().min(1).max(100),
});
export type TeamInput = z.infer<typeof teamInputSchema>;

export const workerInputSchema = z.object({
  name: z.string().trim().min(2, "Enter the worker's name.").max(80),
  phone: z.string().trim().min(1, "Enter a mobile number."),
  tradeId: tradeSlugSchema,
  yearsExp: z.number().int().min(0).max(60).optional(),
});
export type WorkerInput = z.infer<typeof workerInputSchema>;

export const requirementInputSchema = z.object({
  tradeId: tradeSlugSchema,
  headcount: z.number().int().min(1).max(500),
  /** Whole rupees per unit of the pay model */
  rate: z.number().int().min(1, "Set a rate for every trade.").max(1_000_000),
});

export const shiftTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 08:00.");

const dayString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.");

export const jobInputSchema = z
  .object({
    siteId: z.string().min(1, "Pick a site."),
    title: z.string().trim().min(3).max(140).optional(),
    notes: z.string().trim().max(2000).optional(),
    startDate: dayString,
    endDate: dayString,
    hoursPerDay: z.number().int().min(1).max(16),
    payModel: z.enum(["PER_DAY", "PER_HOUR", "FIXED", "PER_SQFT"]),
    food: z.boolean().default(false),
    stay: z.boolean().default(false),
    tools: z.boolean().default(false),
    requirements: z.array(requirementInputSchema).min(1, "Pick at least one trade."),
    invitedTeamId: z.string().optional(),
    shiftStart: shiftTimeSchema.optional(),
    shiftEnd: shiftTimeSchema.optional(),
  })
  .refine((j) => j.endDate >= j.startDate, { message: "End date must be on or after the start date.", path: ["endDate"] })
  .refine((j) => !j.shiftStart || !j.shiftEnd || j.shiftEnd > j.shiftStart, { message: "Shift end must be after the start.", path: ["shiftEnd"] })
  .refine((j) => new Set(j.requirements.map((r) => r.tradeId)).size === j.requirements.length, {
    message: "Each trade can only appear once.",
    path: ["requirements"],
  });
export type JobInput = z.infer<typeof jobInputSchema>;

export const bidInputSchema = z.object({
  jobId: z.string().min(1),
  kind: z.enum(["APPLY", "OFFER"]),
  /** Whole rupees per worker per day */
  rate: z.number().int().min(100, "Enter a rate.").max(100_000),
  crewSize: z.number().int().min(1, "Crew size must be at least 1.").max(500),
  note: z.string().trim().max(500).optional(),
});
export type BidInput = z.infer<typeof bidInputSchema>;

export const presenceInputSchema = z.object({
  engagementId: z.string().min(1),
  workerIds: z.array(z.string().min(1)).min(1, "Select who is here."),
  lat,
  lng,
  accuracyM: z.number().min(0).max(100_000),
});
export type PresenceInput = z.infer<typeof presenceInputSchema>;

// ---- Attendance layers (step 4) ----

const embedding = z.array(z.number().finite().min(-1000).max(1000)).length(EMBEDDING_LENGTH, "That face scan was incomplete. Please try again.");

export const faceEnrolInputSchema = z.object({
  workerId: z.string().min(1),
  /** The worker said "I agree" on the consent screen */
  consent: z.literal(true, { error: "Consent is needed before we can set up face check-in." }),
  embedding,
  livenessPassed: z.literal(true, { error: "The liveness check did not pass. Please try again." }),
});
export type FaceEnrolInput = z.infer<typeof faceEnrolInputSchema>;

const checkKind = z.enum(["CHECK_IN", "CHECK_OUT", "SPOT_CHECK"]);
const fix = { lat, lng, accuracyM: z.number().min(0).max(100_000), /** How old the GPS reading is, in ms, measured on the phone (so a wrong phone clock cannot matter). Reused for up to 10 minutes. */ fixAgeMs: z.number().min(0).max(24 * 3_600_000) };

export const faceVerifyInputSchema = z.object({
  engagementId: z.string().min(1),
  kind: checkKind,
  spotCheckId: z.string().min(1).optional(),
  /** The person the crew lead tapped; omitted for "Scan next" (the server identifies who it is) */
  expectedWorkerId: z.string().min(1).optional(),
  embedding,
  livenessPassed: z.boolean(),
  ...fix,
});
export type FaceVerifyInput = z.infer<typeof faceVerifyInputSchema>;

export const supervisorRequestInputSchema = z.object({
  engagementId: z.string().min(1),
  kind: checkKind,
  spotCheckId: z.string().min(1).optional(),
  workerId: z.string().min(1),
  ...fix,
});
export type SupervisorRequestInput = z.infer<typeof supervisorRequestInputSchema>;

