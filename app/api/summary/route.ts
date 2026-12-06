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
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";
import type { CommitmentRow, ExpenseRow, MonthlyBudgetRow, ProfileRow } from "@/lib/supabase/types";

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	await ensureUserProfile(auth.supabase, auth.user);

	const { data: profileData, error: profileError } = await auth.supabase
		.from("profiles")
		.select("*")
		.eq("id", auth.user.id)
		.single();

	if (profileError) {
		const mapped = sanitizeSupabaseError(profileError, "Unable to load profile.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	const profile = profileData as ProfileRow;
	const timeZone = profile.timezone || DEFAULT_TIMEZONE;
	const todayDate = getTodayDateInTimeZone(timeZone);
	const currentMonth = normalizePeriodMonth(todayDate)!;

	const url = new URL(request.url);
	const monthParam = url.searchParams.get("month");
	const periodMonth = monthParam ? normalizePeriodMonth(monthParam) : currentMonth;
	if (!periodMonth) {
		return auth.json({ error: "Invalid month parameter." }, 400);
	}

	const monthRange = getMonthDateRange(periodMonth);
	const prevMonth = shiftPeriodMonth(periodMonth, -1);
	const prevMonthRange = getMonthDateRange(prevMonth);
	const weekRange = getWeekDateRange(todayDate);

	const [budgetRes, monthExpensesRes, prevExpensesRes, weekExpensesRes, commitmentsRes] =
		await Promise.all([
			auth.supabase
				.from("monthly_budgets")
				.select("*")
				.eq("user_id", auth.user.id)
				.eq("period_month", periodMonth)
				.maybeSingle(),
			auth.supabase
				.from("expenses")
				.select("*")
				.eq("user_id", auth.user.id)
				.gte("expense_date", monthRange.start)
				.lte("expense_date", monthRange.end)
				.order("expense_date", { ascending: false })
				.order("created_at", { ascending: false }),
			auth.supabase
				.from("expenses")
				.select("amount_minor")
				.eq("user_id", auth.user.id)
				.gte("expense_date", prevMonthRange.start)
				.lte("expense_date", prevMonthRange.end),
			auth.supabase
				.from("expenses")
				.select("amount_minor")
				.eq("user_id", auth.user.id)
				.gte("expense_date", weekRange.start)
				.lte("expense_date", weekRange.end),
			auth.supabase
				.from("commitments")
				.select("*")
				.eq("user_id", auth.user.id)
				.eq("period_month", periodMonth)
				.order("status", { ascending: false })
				.order("due_date", { ascending: true })
				.order("created_at", { ascending: true }),
		]);

	const firstError =
		budgetRes.error ||
		monthExpensesRes.error ||
		prevExpensesRes.error ||
		weekExpensesRes.error ||
		commitmentsRes.error;

	if (firstError) {
		const mapped = sanitizeSupabaseError(firstError, "Unable to load financial summary.");
		return auth.json({ error: mapped.message }, mapped.status);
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

	return auth.json({
		profile,
		email: auth.user.email,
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
		recentExpenses: monthExpenses.slice(0, 8),
		commitments,
	});
}
