import type {
	CategorySummaryItem,
	DailyAllowanceResult,
	SafeToSpendResult,
} from "@/lib/finance/calculations";
import { formatPaise } from "@/lib/finance/money";
import {
	estimateRecurringMonthlyMinor,
	type RecurringRule,
	type SavingsGoal,
} from "@/lib/finance/planning-types";

export type AdvisorPaceStatus =
	| "no-data"
	| "no-budget"
	| "on-track"
	| "caution"
	| "over-pace"
	| "over-budget";

export type AdvisorRecommendation = {
	id: string;
	title: string;
	detail: string;
	severity: "positive" | "info" | "caution";
	actionPrompt: string;
};

export type AdvisorExpenseItem = {
	category: string;
	amount_minor: number;
	description?: string | null;
	expense_date: string;
};

export type AdvisorSummaryInput = {
	currency: string;
	todayDate: string;
	periodMonth: string;
	budgetMinor: number | null;
	safeToSpend: SafeToSpendResult;
	dailyAllowance: DailyAllowanceResult;
	monthlyExpenseTotalMinor: number;
	previousMonthExpenseTotalMinor: number;
	weeklyExpenseTotalMinor: number;
	unpaidCommitmentTotalMinor: number;
	categoryItems: CategorySummaryItem[];
	monthExpenses: ReadonlyArray<AdvisorExpenseItem>;
};

export type ExpenseAdvisorReport = {
	paceStatus: AdvisorPaceStatus;
	paceLabel: string;
	elapsedDays: number;
	remainingDays: number;
	totalDays: number;
	actualDailyBurnMinor: number;
	targetDailyMinor: number | null;
	projectedMonthSpendMinor: number;
	projectedBudgetVarianceMinor: number | null;
	recurringMonthlyMinor: number;
	goalsTotalRemainingMinor: number;
	topCategory: CategorySummaryItem | null;
	topCategoryTrimSavingsMinor: number;
	topRepeatedItems: Array<{
		label: string;
		category: string;
		count: number;
		totalMinor: number;
	}>;
	recommendations: AdvisorRecommendation[];
};

function clampElapsedDays(
	periodMonth: string,
	todayDate: string,
	dailyAllowance: DailyAllowanceResult,
): number {
	const totalDays = Math.max(1, dailyAllowance.totalDays);
	if (dailyAllowance.status === "past") return totalDays;
	if (dailyAllowance.status === "future") return 1;
	const day = Number.parseInt(todayDate.slice(8, 10), 10);
	if (!Number.isFinite(day) || periodMonth.slice(0, 7) !== todayDate.slice(0, 7)) {
		return Math.max(1, totalDays - Math.max(0, dailyAllowance.remainingDays) + 1);
	}
	return Math.max(1, Math.min(totalDays, day));
}

function summarizeTopDescriptions(
	expenses: ReadonlyArray<AdvisorExpenseItem>,
): Array<{ label: string; category: string; count: number; totalMinor: number }> {
	const groups = new Map<
		string,
		{ label: string; category: string; count: number; totalMinor: number }
	>();
	for (const exp of expenses) {
		const rawLabel = (exp.description || exp.category || "Expense").trim();
		const key = `${rawLabel.toLowerCase()}::${exp.category}`;
		const prev = groups.get(key);
		if (prev) {
			prev.count += 1;
			prev.totalMinor += Number(exp.amount_minor) || 0;
		} else {
			groups.set(key, {
				label: rawLabel,
				category: exp.category,
				count: 1,
				totalMinor: Number(exp.amount_minor) || 0,
			});
		}
	}
	return [...groups.values()]
		.sort((a, b) => b.totalMinor - a.totalMinor || b.count - a.count)
		.slice(0, 3);
}

/**
 * Computes deterministic burn-rate, projection, and expense-grounded advice
 * strictly from recorded SmartSpend transactions, budget, recurring bills, and goals.
 */
export function computeExpenseAdvisorReport(
	input: AdvisorSummaryInput,
	recurring: RecurringRule[] = [],
	goals: SavingsGoal[] = [],
): ExpenseAdvisorReport {
	const cur = input.currency || "INR";
	const totalDays = Math.max(1, input.dailyAllowance.totalDays);
	const elapsedDays = clampElapsedDays(input.periodMonth, input.todayDate, input.dailyAllowance);
	const remainingDays = Math.max(0, input.dailyAllowance.remainingDays);
	const actualDailyBurnMinor =
		input.monthExpenses.length > 0 ? Math.round(input.monthlyExpenseTotalMinor / elapsedDays) : 0;
	const projectedMonthSpendMinor =
		input.dailyAllowance.status === "current"
			? Math.round((input.monthlyExpenseTotalMinor / elapsedDays) * totalDays)
			: input.monthlyExpenseTotalMinor;

	const safeMinor = input.safeToSpend.safeToSpendMinor;
	const targetDailyMinor = input.dailyAllowance.amountMinor;
	const discretionaryCapMinor =
		input.budgetMinor !== null
			? Math.max(0, input.budgetMinor - input.unpaidCommitmentTotalMinor)
			: null;
	const projectedBudgetVarianceMinor =
		discretionaryCapMinor !== null ? discretionaryCapMinor - projectedMonthSpendMinor : null;

	const recurringMonthlyMinor = estimateRecurringMonthlyMinor(recurring);
	const goalsTotalRemainingMinor = goals.reduce(
		(sum, g) => sum + Math.max(0, g.targetMinor - g.contributedMinor),
		0,
	);
	const topCategory = input.categoryItems[0] ?? null;
	const topCategoryTrimSavingsMinor = topCategory ? Math.round(topCategory.amountMinor * 0.15) : 0;
	const topRepeatedItems = summarizeTopDescriptions(input.monthExpenses);

	let paceStatus: AdvisorPaceStatus = "on-track";
	let paceLabel = "On track";

	if (input.monthExpenses.length === 0 && input.budgetMinor === null) {
		paceStatus = "no-data";
		paceLabel = "Add expenses & budget";
	} else if (safeMinor !== null && safeMinor < 0) {
		paceStatus = "over-budget";
		paceLabel = "Over budget";
	} else if (input.budgetMinor === null) {
		paceStatus = "no-budget";
		paceLabel = "No budget set";
	} else if (
		(targetDailyMinor !== null && actualDailyBurnMinor > Math.round(targetDailyMinor * 1.15)) ||
		(projectedBudgetVarianceMinor !== null && projectedBudgetVarianceMinor < 0)
	) {
		paceStatus = "over-pace";
		paceLabel = "High burn pace";
	} else if (
		(targetDailyMinor !== null && actualDailyBurnMinor > targetDailyMinor) ||
		(discretionaryCapMinor !== null &&
			projectedMonthSpendMinor > Math.round(discretionaryCapMinor * 0.9))
	) {
		paceStatus = "caution";
		paceLabel = "Watch daily pace";
	}

	const recommendations: AdvisorRecommendation[] = [];

	// 1. Pace / Budget sustainability advice
	if (input.budgetMinor === null && input.monthExpenses.length > 0) {
		recommendations.push({
			id: "set-budget",
			title: "Set a monthly guardrail",
			detail: `At ${formatPaise(actualDailyBurnMinor, cur)}/day so far, your month is tracking toward ${formatPaise(projectedMonthSpendMinor, cur)}. Set a budget cap to unlock Safe-to-Spend & daily limits.`,
			severity: "info",
			actionPrompt: "How much budget should I set based on my spending?",
		});
	} else if (paceStatus === "over-budget" && safeMinor !== null && input.budgetMinor !== null) {
		recommendations.push({
			id: "over-budget-recovery",
			title: "Pause discretionary spend",
			detail: `Spending and unpaid bills exceed your ${formatPaise(input.budgetMinor, cur)} budget by ${formatPaise(Math.abs(safeMinor), cur)}. Freeze non-essential purchases for the remaining ${remainingDays} day(s).`,
			severity: "caution",
			actionPrompt: "Where should I cut back right now?",
		});
	} else if (
		(paceStatus === "over-pace" || paceStatus === "caution") &&
		targetDailyMinor !== null &&
		projectedBudgetVarianceMinor !== null
	) {
		recommendations.push({
			id: "cap-daily-burn",
			title: `Keep daily spend under ${formatPaise(targetDailyMinor, cur)}`,
			detail: `Your average is ${formatPaise(actualDailyBurnMinor, cur)}/day vs a ${formatPaise(targetDailyMinor, cur)}/day allowance. At this pace you may finish ${formatPaise(Math.abs(projectedBudgetVarianceMinor), cur)} ${projectedBudgetVarianceMinor < 0 ? "over" : "near"} budget.`,
			severity: "caution",
			actionPrompt: "Will my budget last until month-end?",
		});
	} else if (
		paceStatus === "on-track" &&
		projectedBudgetVarianceMinor !== null &&
		projectedBudgetVarianceMinor > 0 &&
		targetDailyMinor !== null
	) {
		recommendations.push({
			id: "surplus-pace",
			title: `Projected surplus: ${formatPaise(projectedBudgetVarianceMinor, cur)}`,
			detail: `Averaging ${formatPaise(actualDailyBurnMinor, cur)}/day stays below your ${formatPaise(targetDailyMinor, cur)}/day limit for ${remainingDays} remaining day(s).`,
			severity: "positive",
			actionPrompt: "How can I save more this month?",
		});
	}

	// 2. Top category / Month-over-Month focus
	if (topCategory && topCategory.amountMinor > 0) {
		const momDeltaMinor =
			input.previousMonthExpenseTotalMinor > 0
				? input.monthlyExpenseTotalMinor - input.previousMonthExpenseTotalMinor
				: null;
		const momSuffix =
			momDeltaMinor !== null && momDeltaMinor > 0
				? ` Total spend is already ${formatPaise(momDeltaMinor, cur)} higher than last month.`
				: "";
		recommendations.push({
			id: "top-category-trim",
			title: `Trim ${topCategory.category} by 15% to save ${formatPaise(topCategoryTrimSavingsMinor, cur)}`,
			detail: `${topCategory.category} accounts for ${topCategory.sharePercent}% (${formatPaise(topCategory.amountMinor, cur)}) across ${topCategory.count} entry/entries.${momSuffix}`,
			severity: topCategory.sharePercent >= 45 ? "caution" : "info",
			actionPrompt: `Analyze my ${topCategory.category} expenses and suggest cuts`,
		});
	}

	// 3. Goals / Recurring fixed-cost advice
	if (goalsTotalRemainingMinor > 0 && safeMinor !== null && safeMinor > 0) {
		const suggestedGoalShiftMinor = Math.min(goalsTotalRemainingMinor, Math.round(safeMinor * 0.2));
		if (suggestedGoalShiftMinor > 0) {
			recommendations.push({
				id: "goal-allocation",
				title: `Move ${formatPaise(suggestedGoalShiftMinor, cur)} toward savings goals`,
				detail: `You still need ${formatPaise(goalsTotalRemainingMinor, cur)} across active goal(s). Reserving 20% of Safe-to-Spend accelerates completion without straining daily allowance.`,
				severity: "positive",
				actionPrompt: "How should I split extra cash across my savings goals?",
			});
		}
	} else if (recurringMonthlyMinor > 0 && input.budgetMinor && input.budgetMinor > 0) {
		const recShare = Math.round((recurringMonthlyMinor / input.budgetMinor) * 100);
		recommendations.push({
			id: "recurring-load",
			title: `Recurring rules take ${recShare}% of budget`,
			detail: `Monthly recurring bills estimate to ${formatPaise(recurringMonthlyMinor, cur)}. Reviewing unused subscriptions frees predictable monthly margin.`,
			severity: recShare >= 50 ? "caution" : "info",
			actionPrompt: "How do recurring bills affect my safe-to-spend?",
		});
	}

	return {
		paceStatus,
		paceLabel,
		elapsedDays,
		remainingDays,
		totalDays,
		actualDailyBurnMinor,
		targetDailyMinor,
		projectedMonthSpendMinor,
		projectedBudgetVarianceMinor,
		recurringMonthlyMinor,
		goalsTotalRemainingMinor,
		topCategory,
		topCategoryTrimSavingsMinor,
		topRepeatedItems,
		recommendations: recommendations.slice(0, 3),
	};
}
