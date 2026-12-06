import type { SupabaseClient } from "@supabase/supabase-js";
import { computeExpenseAdvisorReport } from "@/lib/finance/advisor";
import {
	calculateCategorySummaries,
	calculateDailyAllowance,
	calculateSafeToSpend,
} from "@/lib/finance/calculations";
import {
	DEFAULT_TIMEZONE,
	getMonthDateRange,
	getTodayDateInTimeZone,
	getWeekDateRange,
	normalizePeriodMonth,
	shiftPeriodMonth,
} from "@/lib/finance/dates";
import { formatPaise } from "@/lib/finance/money";
import type { RecurringRule, SavingsGoal } from "@/lib/finance/planning-types";
import type { UserPreferences } from "@/lib/finance/preferences";
import { getUserPreferences } from "@/lib/server/user-state-store";
import type { GroundedFinancialContext } from "@/lib/gemini/client";
import { sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import { ensureUserProfile, type VerifiedUserIdentity } from "@/lib/supabase/server";
import type { CommitmentRow, ExpenseRow, MonthlyBudgetRow, ProfileRow } from "@/lib/supabase/types";

export type LoadedFinancialSummary = {
	profile: ProfileRow;
	email: string | null;
	todayDate: string;
	currentMonth: string;
	periodMonth: string;
	weekRange: { start: string; end: string };
	budget: MonthlyBudgetRow | null;
	safeToSpend: ReturnType<typeof calculateSafeToSpend>;
	dailyAllowance: ReturnType<typeof calculateDailyAllowance>;
	monthlyExpenseTotalMinor: number;
	previousMonthExpenseTotalMinor: number;
	weeklyExpenseTotalMinor: number;
	unpaidCommitmentTotalMinor: number;
	paidCommitmentTotalMinor: number;
	categoryBreakdown: ReturnType<typeof calculateCategorySummaries>;
	monthExpenses: ExpenseRow[];
	recentExpenses: ExpenseRow[];
	commitments: CommitmentRow[];
	preferences: UserPreferences;
};

export async function loadFinancialSummaryForUser(
	supabase: SupabaseClient,
	user: VerifiedUserIdentity,
	monthParam: string | null,
): Promise<{ data: LoadedFinancialSummary } | { error: string; status: number }> {
	await ensureUserProfile(supabase, user);

	const { data: profileData, error: profileError } = await supabase
		.from("profiles")
		.select("*")
		.eq("id", user.id)
		.single();

	if (profileError) {
		const mapped = sanitizeSupabaseError(profileError, "Unable to load profile.");
		return { error: mapped.message, status: mapped.status };
	}

	const profile = profileData as ProfileRow;
	const timeZone = profile.timezone || DEFAULT_TIMEZONE;
	const todayDate = getTodayDateInTimeZone(timeZone);
	const currentMonth = normalizePeriodMonth(todayDate)!;

	const periodMonth = monthParam ? normalizePeriodMonth(monthParam) : currentMonth;
	if (!periodMonth) {
		return { error: "Invalid month parameter.", status: 400 };
	}

	const monthRange = getMonthDateRange(periodMonth);
	const prevMonth = shiftPeriodMonth(periodMonth, -1);
	const prevMonthRange = getMonthDateRange(prevMonth);
	const weekRange = getWeekDateRange(todayDate);

	async function expensesBetween(start: string, end: string) {
		const data: ExpenseRow[] = [];
		for (let offset = 0; ;) {
			const page = await supabase
				.from("expenses")
				.select("*")
				.eq("user_id", user.id)
				.gte("expense_date", start)
				.lte("expense_date", end)
				.order("expense_date", { ascending: false })
				.order("created_at", { ascending: false })
				.order("id")
				.range(offset, offset + 499);
			if (page.error) return { data: null, error: page.error };
			if (!page.data.length) break;
			data.push(...(page.data as ExpenseRow[]));
			offset += page.data.length;
		}
		return { data, error: null };
	}
	const [
		budgetRes,
		monthExpensesRes,
		prevExpensesRes,
		weekExpensesRes,
		commitmentsRes,
		preferences,
	] = await Promise.all([
		supabase
			.from("monthly_budgets")
			.select("*")
			.eq("user_id", user.id)
			.eq("period_month", periodMonth)
			.maybeSingle(),
		expensesBetween(monthRange.start, monthRange.end),
		expensesBetween(prevMonthRange.start, prevMonthRange.end),
		expensesBetween(weekRange.start, weekRange.end),
		supabase
			.from("commitments")
			.select("*")
			.eq("user_id", user.id)
			.eq("period_month", periodMonth)
			.order("status", { ascending: false })
			.order("due_date", { ascending: true })
			.order("created_at", { ascending: true }),
		getUserPreferences(user.id),
	]);

	const firstError =
		budgetRes.error ||
		monthExpensesRes.error ||
		prevExpensesRes.error ||
		weekExpensesRes.error ||
		commitmentsRes.error;

	if (firstError) {
		const mapped = sanitizeSupabaseError(firstError, "Unable to load financial summary.");
		return { error: mapped.message, status: mapped.status };
	}

	const budgetRow = (budgetRes.data ?? null) as MonthlyBudgetRow | null;
	const monthExpenses = (monthExpensesRes.data ?? []) as ExpenseRow[];
	const prevExpenses = (prevExpensesRes.data ?? []) as Array<{ amount_minor: number }>;
	const weekExpenses = (weekExpensesRes.data ?? []) as Array<{ amount_minor: number }>;
	const commitments = (commitmentsRes.data ?? []) as CommitmentRow[];

	const monthlyExpenseTotalMinor = monthExpenses.reduce(
		(sum, item) => sum + Number(item.amount_minor),
		0,
	);
	const previousMonthExpenseTotalMinor = prevExpenses.reduce(
		(sum, item) => sum + Number(item.amount_minor),
		0,
	);
	const weeklyExpenseTotalMinor = weekExpenses.reduce(
		(sum, item) => sum + Number(item.amount_minor),
		0,
	);

	let unpaidCommitmentTotalMinor = 0;
	let paidCommitmentTotalMinor = 0;
	for (const c of commitments) {
		if (c.status === "unpaid") {
			unpaidCommitmentTotalMinor += Number(c.amount_minor);
		} else {
			paidCommitmentTotalMinor += Number(c.amount_minor);
		}
	}

	const safeToSpend = calculateSafeToSpend({
		monthlyBudgetMinor: budgetRow ? Number(budgetRow.amount_minor) : null,
		monthlyExpenseTotalMinor,
		unpaidCommitmentTotalMinor,
	});

	const dailyAllowance = calculateDailyAllowance({
		safeToSpendMinor: safeToSpend.safeToSpendMinor,
		periodMonth,
		todayDate,
	});

	const categoryBreakdown = calculateCategorySummaries(
		monthExpenses.map((e) => ({
			category: e.category,
			amountMinor: Number(e.amount_minor),
		})),
	);

	return {
		data: {
			profile,
			email: user.email,
			todayDate,
			currentMonth,
			periodMonth,
			weekRange,
			budget: budgetRow,
			safeToSpend,
			dailyAllowance,
			monthlyExpenseTotalMinor,
			previousMonthExpenseTotalMinor,
			weeklyExpenseTotalMinor,
			unpaidCommitmentTotalMinor,
			paidCommitmentTotalMinor,
			categoryBreakdown,
			monthExpenses,
			recentExpenses: monthExpenses.slice(0, 8),
			commitments,
			preferences,
		},
	};
}

/**
 * Strips user IDs, email, and database IDs before sending summary context to Gemini.
 */
export function buildGroundedFinancialContext(
	summary: LoadedFinancialSummary,
	extra?: { recurring?: RecurringRule[]; goals?: SavingsGoal[] },
): GroundedFinancialContext {
	const currency = summary.profile.currency || "INR";
	const budgetMinor = summary.budget ? Number(summary.budget.amount_minor) : null;
	const safeMinor = summary.safeToSpend.safeToSpendMinor;
	const dailyMinor = summary.dailyAllowance.amountMinor;
	const advisor = computeExpenseAdvisorReport(
		{
			currency,
			todayDate: summary.todayDate,
			periodMonth: summary.periodMonth,
			budgetMinor,
			safeToSpend: summary.safeToSpend,
			dailyAllowance: summary.dailyAllowance,
			monthlyExpenseTotalMinor: summary.monthlyExpenseTotalMinor,
			previousMonthExpenseTotalMinor: summary.previousMonthExpenseTotalMinor,
			weeklyExpenseTotalMinor: summary.weeklyExpenseTotalMinor,
			unpaidCommitmentTotalMinor: summary.unpaidCommitmentTotalMinor,
			categoryItems: summary.categoryBreakdown.items,
			monthExpenses: summary.monthExpenses,
		},
		extra?.recurring ?? [],
		extra?.goals ?? [],
	);

	return {
		currency,
		periodMonth: summary.periodMonth,
		todayDate: summary.todayDate,
		budgetConfigured: budgetMinor !== null,
		budgetFormatted: budgetMinor !== null ? formatPaise(budgetMinor, currency) : null,
		safeToSpendFormatted: safeMinor !== null ? formatPaise(safeMinor, currency) : null,
		dailyAllowanceFormatted: dailyMinor !== null ? formatPaise(dailyMinor, currency) : null,
		dailyAllowanceNote:
			summary.dailyAllowance.status === "current"
				? `${summary.dailyAllowance.remainingDays} day(s) remaining in this month`
				: summary.dailyAllowance.status,
		monthlySpentFormatted: formatPaise(summary.monthlyExpenseTotalMinor, currency),
		previousMonthSpentFormatted: formatPaise(summary.previousMonthExpenseTotalMinor, currency),
		weeklySpentFormatted: formatPaise(summary.weeklyExpenseTotalMinor, currency),
		unpaidCommitmentsFormatted: formatPaise(summary.unpaidCommitmentTotalMinor, currency),
		paidCommitmentsFormatted: formatPaise(summary.paidCommitmentTotalMinor, currency),
		categoryTotals: summary.categoryBreakdown.items.map((item) => ({
			category: item.category,
			formattedAmount: formatPaise(item.amountMinor, currency),
			sharePercent: item.sharePercent,
		})),
		recentExpenses: summary.recentExpenses.map((exp) => ({
			description: exp.description || exp.category,
			category: exp.category,
			date: exp.expense_date,
			formattedAmount: formatPaise(exp.amount_minor, currency),
		})),
		advisorSignals: {
			paceStatus: advisor.paceStatus,
			paceLabel: advisor.paceLabel,
			elapsedDays: advisor.elapsedDays,
			remainingDays: advisor.remainingDays,
			actualDailyBurnFormatted: formatPaise(advisor.actualDailyBurnMinor, currency),
			projectedMonthSpendFormatted: formatPaise(advisor.projectedMonthSpendMinor, currency),
			recurringMonthlyFormatted: formatPaise(advisor.recurringMonthlyMinor, currency),
			goalsRemainingFormatted: formatPaise(advisor.goalsTotalRemainingMinor, currency),
			topRepeatedItems: advisor.topRepeatedItems.map((item) => ({
				label: item.label,
				category: item.category,
				count: item.count,
				formattedTotal: formatPaise(item.totalMinor, currency),
			})),
			recommendations: advisor.recommendations.map((rec) => ({
				title: rec.title,
				detail: rec.detail,
			})),
		},
	};
}
