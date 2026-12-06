import { z } from "zod";
import { CATEGORY_NAMES } from "./categories";
import { isValidIsoDate, normalizePeriodMonth } from "./dates";
import { MAX_AMOUNT_MINOR } from "./money";

export const uuidSchema = z.string().uuid();

export const positiveMinorSchema = z
	.number()
	.int()
	.min(1, "Amount must be greater than zero.")
	.max(MAX_AMOUNT_MINOR, "Amount exceeds supported maximum.");

export const budgetMinorSchema = z
	.number()
	.int()
	.min(0, "Budget cannot be negative.")
	.max(MAX_AMOUNT_MINOR, "Budget exceeds supported maximum.");

export const categorySchema = z.enum(CATEGORY_NAMES);

export const isoDateSchema = z
	.string()
	.refine(isValidIsoDate, "Enter a valid calendar date (YYYY-MM-DD).");

export const periodMonthSchema = z
	.string()
	.transform((value) => normalizePeriodMonth(value) ?? "")
	.refine((value) => value.length === 10, "Enter a valid month (YYYY-MM).");

export const createExpenseSchema = z.object({
	amountMinor: positiveMinorSchema,
	description: z
		.string()
		.trim()
		.max(240, "Description must be 240 characters or fewer.")
		.default(""),
	category: categorySchema,
	expenseDate: isoDateSchema,
	clientRequestId: uuidSchema.optional(),
});

export const updateExpenseSchema = z
	.object({
		amountMinor: positiveMinorSchema.optional(),
		description: z.string().trim().max(240).optional(),
		category: categorySchema.optional(),
		expenseDate: isoDateSchema.optional(),
	})
	.refine((data) => Object.keys(data).length > 0, "At least one field must be updated.");

export const upsertBudgetSchema = z.object({
	periodMonth: periodMonthSchema,
	amountMinor: budgetMinorSchema,
});

export const createCommitmentSchema = z.object({
	periodMonth: periodMonthSchema,
	name: z
		.string()
		.trim()
		.min(1, "Commitment name is required.")
		.max(120, "Commitment name must be 120 characters or fewer."),
	amountMinor: positiveMinorSchema,
	category: categorySchema,
	dueDate: isoDateSchema,
});

export const updateCommitmentSchema = z
	.object({
		name: z.string().trim().min(1).max(120).optional(),
		amountMinor: positiveMinorSchema.optional(),
		category: categorySchema.optional(),
		dueDate: isoDateSchema.optional(),
	})
	.refine((data) => Object.keys(data).length > 0, "At least one field must be updated.");

export const payCommitmentSchema = z.object({
	expenseDate: isoDateSchema.optional(),
	existingExpenseId: uuidSchema.optional(),
});

export const unpayCommitmentSchema = z.object({
	deleteExpense: z.boolean().default(false),
});

export const updateProfileSchema = z.object({
	displayName: z.string().trim().max(100, "Display name must be 100 characters or fewer."),
	timezone: z.string().trim().min(1).max(64),
});

export const ALLOWED_INTERNAL_PREFIXES = [
	"/home",
	"/activity",
	"/budget",
	"/rooms",
	"/insights",
	"/settings",
] as const;

/**
 * Prevents open redirects by allowing only known internal application paths.
 */
export function sanitizeRedirectPath(
	candidate: string | null | undefined,
	fallback: string = "/home",
): string {
	if (!candidate) return fallback;
	const trimmed = candidate.trim();
	if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
		return fallback;
	}
	try {
		const parsed = new URL(trimmed, "https://smartspend.local");
		if (parsed.origin !== "https://smartspend.local") return fallback;
		const path = parsed.pathname;
		const allowed = ALLOWED_INTERNAL_PREFIXES.some(
			(prefix) => path === prefix || path.startsWith(`${prefix}/`),
		);
		return allowed ? `${path}${parsed.search}` : fallback;
	} catch {
		return fallback;
	}
}
