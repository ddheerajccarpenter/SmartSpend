import {
	DEFAULT_TIMEZONE,
	getTodayDateInTimeZone,
	normalizePeriodMonth,
} from "@/lib/finance/dates";
import { createCommitmentSchema } from "@/lib/finance/schemas";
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
		.from("commitments")
		.select("*")
		.eq("user_id", auth.user.id)
		.eq("period_month", periodMonth)
		.order("status", { ascending: false }) // unpaid before paid alphabetically? 'unpaid' > 'paid'
		.order("due_date", { ascending: true })
		.order("created_at", { ascending: true });

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to load commitments.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ commitments: data ?? [], periodMonth });
}

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "commitments.create",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = createCommitmentSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Invalid commitment input." },
			400,
		);
	}

	const { data, error } = await auth.supabase
		.from("commitments")
		.insert({
			user_id: auth.user.id,
			period_month: parsed.data.periodMonth,
			name: parsed.data.name,
			amount_minor: parsed.data.amountMinor,
			category: parsed.data.category,
			due_date: parsed.data.dueDate,
			status: "unpaid",
			paid_expense_id: null,
		})
		.select("*")
		.single();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to save commitment.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ commitment: data }, 201);
}
