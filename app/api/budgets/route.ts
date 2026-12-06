import {
	DEFAULT_TIMEZONE,
	getTodayDateInTimeZone,
	normalizePeriodMonth,
} from "@/lib/finance/dates";
import { upsertBudgetSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	const url = new URL(request.url);
	const monthParam = url.searchParams.get("month");
	const fallbackMonth = normalizePeriodMonth(getTodayDateInTimeZone(DEFAULT_TIMEZONE))!;
	const periodMonth = monthParam ? normalizePeriodMonth(monthParam) : fallbackMonth;

	if (!periodMonth) {
		return auth.json({ error: "Invalid month parameter." }, 400);
	}

	const { data, error } = await auth.supabase
		.from("monthly_budgets")
		.select("*")
		.eq("user_id", auth.user.id)
		.eq("period_month", periodMonth)
		.maybeSingle();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to load monthly budget.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ budget: data, periodMonth });
}

export async function PUT(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "budgets.upsert",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = upsertBudgetSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid budget input." }, 400);
	}

	const { data, error } = await auth.supabase
		.from("monthly_budgets")
		.upsert(
			{
				user_id: auth.user.id,
				period_month: parsed.data.periodMonth,
				amount_minor: parsed.data.amountMinor,
			},
			{ onConflict: "user_id,period_month" },
		)
		.select("*")
		.single();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to save monthly budget.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ budget: data });
}
