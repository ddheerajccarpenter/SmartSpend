import { CATEGORY_NAMES, type ExpenseCategory } from "./categories";
import { getRemainingDaysInMonth } from "./dates";

export type SafeToSpendResult = {
	monthlyBudgetMinor: number | null;
	monthlyExpenseTotalMinor: number;
	unpaidCommitmentTotalMinor: number;
	safeToSpendMinor: number | null;
	state: "no-budget" | "positive" | "zero" | "over-budget";
};

/**
 * Deterministic Safe-to-Spend calculation in integer minor currency units (paise).
 * Allows negative values when spending + unpaid commitments exceed the monthly budget.
 */
export function calculateSafeToSpend(params: {
	monthlyBudgetMinor: number | null;
	monthlyExpenseTotalMinor: number;
	unpaidCommitmentTotalMinor: number;
}): SafeToSpendResult {
	const { monthlyBudgetMinor, monthlyExpenseTotalMinor, unpaidCommitmentTotalMinor } = params;

	if (monthlyBudgetMinor === null) {
		return {
			monthlyBudgetMinor: null,
			monthlyExpenseTotalMinor,
			unpaidCommitmentTotalMinor,
			safeToSpendMinor: null,
			state: "no-budget",
		};
	}

	const safeToSpendMinor =
		monthlyBudgetMinor - monthlyExpenseTotalMinor - unpaidCommitmentTotalMinor;

	const state = safeToSpendMinor > 0 ? "positive" : safeToSpendMinor === 0 ? "zero" : "over-budget";

	return {
		monthlyBudgetMinor,
		monthlyExpenseTotalMinor,
		unpaidCommitmentTotalMinor,
		safeToSpendMinor,
		state,
	};
}

export type DailyAllowanceResult = {
	amountMinor: number | null;
	status: "no-budget" | "past" | "current" | "future";
	remainingDays: number;
	totalDays: number;
};

/**
 * Deterministic integer-paise daily allowance using floor division so
 * remainingDays * dailyAllowanceMinor never exceeds max(0, safeToSpendMinor).
 * Returns null amountMinor for past months or when no budget is configured.
 */
export function calculateDailyAllowance(params: {
	safeToSpendMinor: number | null;
	periodMonth: string;
	todayDate: string;
}): DailyAllowanceResult {
	const { safeToSpendMinor, periodMonth, todayDate } = params;
	const monthTiming = getRemainingDaysInMonth(periodMonth, todayDate);

	if (safeToSpendMinor === null) {
		return {
			amountMinor: null,
			status: "no-budget",
			remainingDays: monthTiming.remainingDays,
			totalDays: monthTiming.totalDays,
		};
	}

	if (monthTiming.status === "past") {
		return {
			amountMinor: null,
			status: "past",
			remainingDays: 0,
			totalDays: monthTiming.totalDays,
		};
	}

	const distributable = Math.max(0, safeToSpendMinor);
	const divisor =
		monthTiming.status === "current" ? monthTiming.remainingDays : monthTiming.totalDays;
	const amountMinor = divisor > 0 ? Math.floor(distributable / divisor) : 0;

	return {
		amountMinor,
		status: monthTiming.status,
		remainingDays: monthTiming.remainingDays,
		totalDays: monthTiming.totalDays,
	};
}

export type CategorySummaryItem = {
	category: ExpenseCategory;
	amountMinor: number;
	sharePercent: number;
	count: number;
};

export function calculateCategorySummaries(
	expenses: ReadonlyArray<{ category: string; amountMinor: number }>,
): {
	totalMinor: number;
	items: CategorySummaryItem[];
} {
	const totals = new Map<ExpenseCategory, { amountMinor: number; count: number }>();
	for (const cat of CATEGORY_NAMES) {
		totals.set(cat, { amountMinor: 0, count: 0 });
	}

	let totalMinor = 0;
	for (const item of expenses) {
		const category = (CATEGORY_NAMES as readonly string[]).includes(item.category)
			? (item.category as ExpenseCategory)
			: "Other";
		const entry = totals.get(category)!;
		entry.amountMinor += item.amountMinor;
		entry.count += 1;
		totalMinor += item.amountMinor;
	}

	if (totalMinor === 0) {
		return { totalMinor: 0, items: [] };
	}

	const items: CategorySummaryItem[] = [];
	for (const [category, entry] of totals.entries()) {
		if (entry.count === 0) continue;
		const sharePercent = Math.round((entry.amountMinor * 1000) / totalMinor) / 10;
		items.push({
			category,
			amountMinor: entry.amountMinor,
			sharePercent,
			count: entry.count,
		});
	}

	items.sort((a, b) => b.amountMinor - a.amountMinor);
	return { totalMinor, items };
}
