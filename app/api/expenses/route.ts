import { CATEGORY_NAMES } from "@/lib/finance/categories";
import {
	DEFAULT_TIMEZONE,
	getMonthDateRange,
	getTodayDateInTimeZone,
	getWeekDateRange,
	normalizePeriodMonth,
} from "@/lib/finance/dates";
import { createExpenseSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import type { ExpenseRow } from "@/lib/supabase/types";

function escapeLikePattern(value: string): string {
	return value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	const url = new URL(request.url);
	const period = url.searchParams.get("period") ?? "month";
	const monthParam = url.searchParams.get("month");
	const category = url.searchParams.get("category");
	const search = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
	const limitRaw = Number.parseInt(url.searchParams.get("limit") ?? "50", 10);
	const offsetRaw = Number.parseInt(url.searchParams.get("offset") ?? "0", 10);
	const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(200, limitRaw)) : 50;
	const offset = Number.isFinite(offsetRaw) ? Math.max(0, offsetRaw) : 0;

	const { data: profile } = await auth.supabase
		.from("profiles")
		.select("timezone")
		.eq("id", auth.user.id)
		.maybeSingle();

	const timeZone =
		profile && typeof profile.timezone === "string" ? profile.timezone : DEFAULT_TIMEZONE;
	const todayDate = getTodayDateInTimeZone(timeZone);

	let query = auth.supabase
		.from("expenses")
		.select("*", { count: "exact" })
		.eq("user_id", auth.user.id)
		.order("expense_date", { ascending: false })
		.order("created_at", { ascending: false })
		.range(offset, offset + limit - 1);

	if (period === "today") {
		query = query.eq("expense_date", todayDate);
	} else if (period === "week") {
		const week = getWeekDateRange(todayDate);
		query = query.gte("expense_date", week.start).lte("expense_date", week.end);
	} else if (period === "month") {
		const targetMonth =
			normalizePeriodMonth(monthParam ?? todayDate) ?? normalizePeriodMonth(todayDate)!;
		const monthRange = getMonthDateRange(targetMonth);
		query = query.gte("expense_date", monthRange.start).lte("expense_date", monthRange.end);
	}

	if (category && category !== "all") {
		if (!(CATEGORY_NAMES as readonly string[]).includes(category)) {
			return auth.json({ error: "Invalid category filter." }, 400);
		}
		query = query.eq("category", category);
	}

	if (search) {
		query = query.ilike("description", `%${escapeLikePattern(search)}%`);
	}

	const { data, count, error } = await query;
	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to load expenses.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	const expenses = (data ?? []) as ExpenseRow[];
	const totalMinor = expenses.reduce((sum, item) => sum + Number(item.amount_minor), 0);

	return auth.json({
		expenses,
		count: count ?? expenses.length,
		totalMinor,
		limit,
		offset,
	});
}

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "expenses.create",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = createExpenseSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid expense data." }, 400);
	}

	const { amountMinor, description, category, expenseDate, clientRequestId } = parsed.data;

	if (clientRequestId) {
		const { data: existing } = await auth.supabase
			.from("expenses")
			.select("*")
			.eq("user_id", auth.user.id)
			.eq("client_request_id", clientRequestId)
			.maybeSingle();

		if (existing) {
			return auth.json({ expense: existing, deduplicated: true }, 200);
		}
	}

	const { data, error } = await auth.supabase
		.from("expenses")
		.insert({
			user_id: auth.user.id,
			amount_minor: amountMinor,
			description,
			category,
			expense_date: expenseDate,
			source: "manual",
			client_request_id: clientRequestId ?? null,
		})
		.select("*")
		.single();

	if (error) {
		if (clientRequestId && (error as { code?: string }).code === "23505") {
			const { data: existing } = await auth.supabase
				.from("expenses")
				.select("*")
				.eq("user_id", auth.user.id)
				.eq("client_request_id", clientRequestId)
				.maybeSingle();
			if (existing) {
				return auth.json({ expense: existing, deduplicated: true }, 200);
			}
		}
		const mapped = sanitizeSupabaseError(error, "Unable to save expense.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ expense: data }, 201);
}
