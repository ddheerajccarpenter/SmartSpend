import { z } from "zod";
import { CATEGORY_NAMES } from "./categories";
import { isoDateSchema } from "./schemas";

export const recurringRuleSchema = z.object({
	id: z.string().uuid(),
	name: z.string().trim().min(1).max(120),
	amountMinor: z.number().int().min(1).max(100_000_000_000),
	category: z.enum(CATEGORY_NAMES),
	frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
	startDate: isoDateSchema,
	endDate: isoDateSchema.nullable().default(null),
	nextDueDate: isoDateSchema,
	status: z.enum(["active", "paused", "canceled"]).default("active"),
	isSubscription: z.boolean().default(true),
	autoRecord: z.boolean().default(false),
	reminderEnabled: z.boolean().default(true),
	lastRecordedDate: isoDateSchema.nullable().default(null),
	createdAt: z.string(),
});
export type RecurringRule = z.infer<typeof recurringRuleSchema>;

export const savingsGoalSchema = z.object({
	id: z.string().uuid(),
	name: z.string().trim().min(1).max(100),
	targetMinor: z.number().int().min(1).max(100_000_000_000),
	contributedMinor: z.number().int().min(0).max(100_000_000_000).default(0),
	targetDate: isoDateSchema.nullable().default(null),
	monthlyContributionMinor: z.number().int().min(0).max(100_000_000_000).nullable().default(null),
	createdAt: z.string(),
});
export type SavingsGoal = z.infer<typeof savingsGoalSchema>;

export const categoryRuleSchema = z.object({
	id: z.string().uuid(),
	keyword: z.string().trim().min(2).max(60),
	category: z.enum(CATEGORY_NAMES),
	createdAt: z.string(),
});
export type CategoryRule = z.infer<typeof categoryRuleSchema>;

export const walletAccountSchema = z.object({
	id: z.string().uuid(),
	name: z.string().trim().min(1).max(60),
	kind: z.enum(["cash", "upi", "bank", "card"]),
	balanceMinor: z.number().int().min(-100_000_000_000).max(100_000_000_000),
	updatedAt: z.string(),
});
export type WalletAccount = z.infer<typeof walletAccountSchema>;

export const walletTransferSchema = z.object({
	id: z.string().uuid(),
	fromAccountId: z.string().uuid(),
	toAccountId: z.string().uuid(),
	amountMinor: z.number().int().min(1).max(100_000_000_000),
	note: z.string().trim().max(120).default(""),
	transferDate: isoDateSchema,
	createdAt: z.string(),
});
export type WalletTransfer = z.infer<typeof walletTransferSchema>;

export type WalletLedgerState = {
	accounts: WalletAccount[];
	transfers: WalletTransfer[];
};

export function estimateRecurringMonthlyMinor(rules: RecurringRule[]): number {
	let total = 0;
	for (const r of rules) {
		if (r.status !== "active") continue;
		if (r.frequency === "daily") total += r.amountMinor * 30;
		else if (r.frequency === "weekly") total += Math.round((r.amountMinor * 52) / 12);
		else if (r.frequency === "yearly") total += Math.round(r.amountMinor / 12);
		else total += r.amountMinor;
	}
	return total;
}
