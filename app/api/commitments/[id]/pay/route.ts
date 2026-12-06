import { payCommitmentSchema, uuidSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";

type RouteParams = {
	params: Promise<{ id: string }>;
};

export async function POST(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "commitments.pay",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid commitment ID." }, 400);
	}

	let body: unknown = {};
	try {
		const text = await request.text();
		if (text.trim()) {
			body = JSON.parse(text);
		}
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = payCommitmentSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid payment input." }, 400);
	}

	const { data, error } = await auth.supabase.rpc("pay_commitment", {
		p_commitment_id: id,
		p_expense_date: parsed.data.expenseDate ?? null,
		p_existing_expense_id: parsed.data.existingExpenseId ?? null,
	});

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to record commitment payment.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ payment: data });
}
