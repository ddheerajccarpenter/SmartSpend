import { computeExpenseAdvisorReport } from "@/lib/finance/advisor";
import type { ExpenseCategory } from "@/lib/finance/categories";
import { formatPaise } from "@/lib/finance/money";
import type { LoadedFinancialSummary } from "@/lib/finance/summary-server";
import {
	answerSmartSpendQuestion,
	GeminiRequestError,
	generateGroundedObservations,
} from "@/lib/gemini/client";
import type { GeminiServerConfig } from "@/lib/gemini/env";
import {
	isObviouslyOutOfScopeQuestion,
	OUT_OF_SCOPE_REFUSAL,
	type AskOutput,
	type ObservationsOutput,
} from "@/lib/gemini/schemas";
import {
	estimateRecurringMonthlyMinor,
	type CategoryRule,
	type RecurringRule,
	type SavingsGoal,
} from "@/lib/finance/planning-types";
export { estimateRecurringMonthlyMinor };

export type FinancialToolSnapshot = {
	todaySpentMinor: number;
	weeklySpentMinor: number;
	monthlySpentMinor: number;
	previousMonthSpentMinor: number;
	budgetMinor: number | null;
	safeToSpendMinor: number | null;
	dailyAllowanceMinor: number | null;
	recurringMonthlyMinor: number;
	goalsTotalTargetMinor: number;
	goalsTotalSavedMinor: number;
};

export function matchUserCategoryRule(
	description: string,
	rules: CategoryRule[],
): ExpenseCategory | null {
	const haystack = description.toLowerCase();
	for (const rule of rules) {
		const needle = rule.keyword.trim().toLowerCase();
		if (needle.length >= 2 && haystack.includes(needle)) {
			return rule.category;
		}
	}
	return null;
}

export function computeDeterministicMetrics(
	summary: LoadedFinancialSummary,
	recurring: RecurringRule[] = [],
	goals: SavingsGoal[] = [],
): FinancialToolSnapshot {
	const todaySpentMinor = summary.monthExpenses
		.filter((e) => e.expense_date === summary.todayDate)
		.reduce((sum, e) => sum + Number(e.amount_minor), 0);

	return {
		todaySpentMinor,
		weeklySpentMinor: summary.weeklyExpenseTotalMinor,
		monthlySpentMinor: summary.monthlyExpenseTotalMinor,
		previousMonthSpentMinor: summary.previousMonthExpenseTotalMinor,
		budgetMinor: summary.budget ? Number(summary.budget.amount_minor) : null,
		safeToSpendMinor: summary.safeToSpend.safeToSpendMinor,
		dailyAllowanceMinor: summary.dailyAllowance.amountMinor,
		recurringMonthlyMinor: estimateRecurringMonthlyMinor(recurring),
		goalsTotalTargetMinor: goals.reduce((s, g) => s + g.targetMinor, 0),
		goalsTotalSavedMinor: goals.reduce((s, g) => s + g.contributedMinor, 0),
	};
}

/**
 * Answers deterministic balance/total queries directly from database totals without wasting an LLM call.
 */
export function tryAnswerDeterministicQuestion(
	question: string,
	summary: LoadedFinancialSummary,
	recurring: RecurringRule[],
	goals: SavingsGoal[],
): AskOutput | null {
	const q = question.trim().toLowerCase();
	const currency = summary.profile.currency || "INR";
	const metrics = computeDeterministicMetrics(summary, recurring, goals);

	if (/\b(today|aaj)\b/.test(q) && /\b(spend|spent|kharch|total|much)\b/.test(q)) {
		const todayRows = summary.monthExpenses.filter((e) => e.expense_date === summary.todayDate);
		return {
			inScope: true,
			answer:
				todayRows.length > 0
					? `You have spent ${formatPaise(metrics.todaySpentMinor, currency)} across ${todayRows.length} expense(s) on ${summary.todayDate}.`
					: `You have no recorded expenses for ${summary.todayDate} yet.`,
			highlights: [
				`Today (${summary.todayDate}): ${formatPaise(metrics.todaySpentMinor, currency)}`,
				`Entries: ${todayRows.length}`,
			],
		};
	}

	if (/\b(this month|monthly|month)\b/.test(q) && /\b(spend|spent|total|much)\b/.test(q)) {
		return {
			inScope: true,
			answer: `For ${summary.periodMonth.slice(0, 7)}, your recorded spending is ${formatPaise(metrics.monthlySpentMinor, currency)} across ${summary.monthExpenses.length} transaction(s).`,
			highlights: [
				`Month spending: ${formatPaise(metrics.monthlySpentMinor, currency)}`,
				`This week (${summary.weekRange.start} to ${summary.weekRange.end}): ${formatPaise(metrics.weeklySpentMinor, currency)}`,
			],
		};
	}

	if (
		/\b(budget|safe to spend|left|remaining)\b/.test(q) &&
		/\b(how much|what|status|left|remaining)\b/.test(q)
	) {
		if (metrics.budgetMinor === null || metrics.safeToSpendMinor === null) {
			return {
				inScope: true,
				answer: `No monthly budget is configured for ${summary.periodMonth.slice(0, 7)} yet. Set a monthly budget on the Budget tab to track remaining Safe-to-Spend.`,
				highlights: [`Spent this month: ${formatPaise(metrics.monthlySpentMinor, currency)}`],
			};
		}
		const stateText =
			metrics.safeToSpendMinor < 0
				? `over budget by ${formatPaise(Math.abs(metrics.safeToSpendMinor), currency)}`
				: `${formatPaise(metrics.safeToSpendMinor, currency)} safe to spend`;
		return {
			inScope: true,
			answer: `Out of your ${formatPaise(metrics.budgetMinor, currency)} budget for ${summary.periodMonth.slice(0, 7)}, you have spent ${formatPaise(metrics.monthlySpentMinor, currency)} and reserved ${formatPaise(summary.unpaidCommitmentTotalMinor, currency)} in unpaid commitments, leaving ${stateText}.`,
			highlights: [
				`Budget: ${formatPaise(metrics.budgetMinor, currency)}`,
				`Safe to spend: ${formatPaise(metrics.safeToSpendMinor, currency)}`,
				metrics.dailyAllowanceMinor !== null
					? `Daily allowance: ${formatPaise(metrics.dailyAllowanceMinor, currency)}`
					: `Commitments unpaid: ${formatPaise(summary.unpaidCommitmentTotalMinor, currency)}`,
			],
		};
	}

	if (/\b(where did i spend most|top category|highest category|category)\b/.test(q)) {
		const top = summary.categoryBreakdown.items[0];
		if (!top) {
			return {
				inScope: true,
				answer: `There are no expenses recorded in ${summary.periodMonth.slice(0, 7)} yet.`,
				highlights: [],
			};
		}
		return {
			inScope: true,
			answer: `Your highest spending category for ${summary.periodMonth.slice(0, 7)} is ${top.category} at ${formatPaise(top.amountMinor, currency)} (${top.sharePercent}% of monthly spending).`,
			highlights: summary.categoryBreakdown.items
				.slice(0, 3)
				.map((c) => `${c.category}: ${formatPaise(c.amountMinor, currency)} (${c.sharePercent}%)`),
		};
	}

	return null;
}

export function buildDeterministicAdvisorReply(
	summary: LoadedFinancialSummary,
	recurring: RecurringRule[] = [],
	goals: SavingsGoal[] = [],
): AskOutput {
	const currency = summary.profile.currency || "INR";
	const advisor = computeExpenseAdvisorReport(
		{
			currency,
			todayDate: summary.todayDate,
			periodMonth: summary.periodMonth,
			budgetMinor: summary.budget ? Number(summary.budget.amount_minor) : null,
			safeToSpend: summary.safeToSpend,
			dailyAllowance: summary.dailyAllowance,
			monthlyExpenseTotalMinor: summary.monthlyExpenseTotalMinor,
			previousMonthExpenseTotalMinor: summary.previousMonthExpenseTotalMinor,
			weeklyExpenseTotalMinor: summary.weeklyExpenseTotalMinor,
			unpaidCommitmentTotalMinor: summary.unpaidCommitmentTotalMinor,
			categoryItems: summary.categoryBreakdown.items,
			monthExpenses: summary.monthExpenses,
		},
		recurring,
		goals,
	);

	if (summary.monthExpenses.length === 0) {
		return {
			inScope: true,
			answer: `You have no recorded expenses in ${summary.periodMonth.slice(0, 7)} yet. Log a few transactions and set a monthly budget so SmartSpend can compute your daily burn pace and savings advice.`,
			highlights: [],
		};
	}

	const firstRec = advisor.recommendations[0];
	const secondRec = advisor.recommendations[1];
	const parts = [
		`At ${formatPaise(advisor.actualDailyBurnMinor, currency)}/day over ${advisor.elapsedDays} elapsed day(s), your month is projecting toward ${formatPaise(advisor.projectedMonthSpendMinor, currency)} (${advisor.paceLabel}).`,
		firstRec ? `${firstRec.title}: ${firstRec.detail}` : "",
		secondRec ? `${secondRec.title}.` : "",
	].filter(Boolean);

	const highlights: string[] = [
		`Daily burn: ${formatPaise(advisor.actualDailyBurnMinor, currency)}/day`,
		advisor.targetDailyMinor !== null
			? `Target allowance: ${formatPaise(advisor.targetDailyMinor, currency)}/day`
			: `Projected month: ${formatPaise(advisor.projectedMonthSpendMinor, currency)}`,
	];
	if (advisor.topCategory) {
		highlights.push(
			`15% ${advisor.topCategory.category} trim = ${formatPaise(advisor.topCategoryTrimSavingsMinor, currency)} saved`,
		);
	}

	return {
		inScope: true,
		answer: parts.join(" "),
		highlights: highlights.slice(0, 3),
	};
}

export function buildDeterministicFallbackObservations(
	summary: LoadedFinancialSummary,
): ObservationsOutput {
	const currency = summary.profile.currency || "INR";
	const advisor = computeExpenseAdvisorReport({
		currency,
		todayDate: summary.todayDate,
		periodMonth: summary.periodMonth,
		budgetMinor: summary.budget ? Number(summary.budget.amount_minor) : null,
		safeToSpend: summary.safeToSpend,
		dailyAllowance: summary.dailyAllowance,
		monthlyExpenseTotalMinor: summary.monthlyExpenseTotalMinor,
		previousMonthExpenseTotalMinor: summary.previousMonthExpenseTotalMinor,
		weeklyExpenseTotalMinor: summary.weeklyExpenseTotalMinor,
		unpaidCommitmentTotalMinor: summary.unpaidCommitmentTotalMinor,
		categoryItems: summary.categoryBreakdown.items,
		monthExpenses: summary.monthExpenses,
	});
	const top = summary.categoryBreakdown.items[0];
	const observations: string[] = [
		`Recorded ${summary.monthExpenses.length} expense(s) totaling ${formatPaise(summary.monthlyExpenseTotalMinor, currency)} (${formatPaise(advisor.actualDailyBurnMinor, currency)}/day average).`,
	];
	if (top) {
		observations.push(
			`${top.category} leads spending at ${formatPaise(top.amountMinor, currency)} (${top.sharePercent}%). Trimming it by 15% frees ${formatPaise(advisor.topCategoryTrimSavingsMinor, currency)}.`,
		);
	}
	if (summary.safeToSpend.safeToSpendMinor !== null) {
		observations.push(
			summary.safeToSpend.safeToSpendMinor >= 0
				? `${formatPaise(summary.safeToSpend.safeToSpendMinor, currency)} remains safe to spend (${advisor.paceLabel}).`
				: `Spending and unpaid commitments exceed the monthly budget by ${formatPaise(Math.abs(summary.safeToSpend.safeToSpendMinor), currency)}.`,
		);
	}
	return {
		headline: `${summary.periodMonth.slice(0, 7)} snapshot · ${formatPaise(summary.monthlyExpenseTotalMinor, currency)}`,
		observations: observations.slice(0, 4),
	};
}

export async function generateWeeklyObservationsWithFallback(
	geminiConfig: GeminiServerConfig,
	summary: LoadedFinancialSummary,
	groundedContext: Parameters<typeof generateGroundedObservations>[1],
): Promise<{ output: ObservationsOutput; usedFallback: boolean }> {
	if (!geminiConfig.configured) {
		return { output: buildDeterministicFallbackObservations(summary), usedFallback: true };
	}
	try {
		const output = await generateGroundedObservations(geminiConfig, groundedContext);
		return { output, usedFallback: false };
	} catch (err) {
		if (err instanceof GeminiRequestError) {
			return { output: buildDeterministicFallbackObservations(summary), usedFallback: true };
		}
		throw err;
	}
}

export async function answerQuestionWithTools(
	geminiConfig: GeminiServerConfig,
	question: string,
	summary: LoadedFinancialSummary,
	groundedContext: Parameters<typeof answerSmartSpendQuestion>[2],
	recurring: RecurringRule[],
	goals: SavingsGoal[],
): Promise<{ output: AskOutput; deterministic: boolean }> {
	if (isObviouslyOutOfScopeQuestion(question)) {
		return {
			output: {
				inScope: false,
				answer: OUT_OF_SCOPE_REFUSAL,
				highlights: [],
			},
			deterministic: true,
		};
	}

	const deterministicReply = tryAnswerDeterministicQuestion(question, summary, recurring, goals);
	if (deterministicReply) {
		return { output: deterministicReply, deterministic: true };
	}

	if (!geminiConfig.configured) {
		return {
			output: buildDeterministicAdvisorReply(summary, recurring, goals),
			deterministic: true,
		};
	}

	try {
		const output = await answerSmartSpendQuestion(geminiConfig, question, groundedContext);
		return { output, deterministic: false };
	} catch (err) {
		if (err instanceof GeminiRequestError) {
			return {
				output: buildDeterministicAdvisorReply(summary, recurring, goals),
				deterministic: true,
			};
		}
		throw err;
	}
}
