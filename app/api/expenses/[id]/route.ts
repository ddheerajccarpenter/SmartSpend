import { updateExpenseSchema, uuidSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import type { ExpenseRow } from "@/lib/supabase/types";

type RouteParams = {
	params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "expenses.update",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid expense ID." }, 400);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = updateExpenseSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid expense update." }, 400);
	}

	const { data: existing, error: fetchError } = await auth.supabase
		.from("expenses")
		.select("*")
		.eq("id", id)
		.eq("user_id", auth.user.id)
		.maybeSingle();

	if (fetchError) {
		const mapped = sanitizeSupabaseError(fetchError, "Unable to locate expense.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	if (!existing) {
		return auth.json({ error: "Expense not found." }, 404);
	}

	const row = existing as ExpenseRow;
	if (
		row.linked_commitment_id &&
		parsed.data.amountMinor !== undefined &&
		parsed.data.amountMinor !== row.amount_minor
	) {
		return auth.json(
			{
				error:
					"This expense is linked to a paid commitment. Reverse the commitment payment in Budget before changing its amount.",
			},
			409,
		);
	}

	const updateFields: Record<string, unknown> = {};
	if (parsed.data.amountMinor !== undefined) updateFields.amount_minor = parsed.data.amountMinor;
	if (parsed.data.description !== undefined) updateFields.description = parsed.data.description;
	if (parsed.data.category !== undefined) updateFields.category = parsed.data.category;
	if (parsed.data.expenseDate !== undefined) updateFields.expense_date = parsed.data.expenseDate;

	const { data, error } = await auth.supabase
		.from("expenses")
		.update(updateFields)
		.eq("id", id)
		.eq("user_id", auth.user.id)
		.select("*")
		.single();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to update expense.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ expense: data });
}

export async function DELETE(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "expenses.delete",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid expense ID." }, 400);
	}

	const { data: existing, error: fetchError } = await auth.supabase
		.from("expenses")
		.select("id, linked_commitment_id")
		.eq("id", id)
		.eq("user_id", auth.user.id)
		.maybeSingle();

	if (fetchError) {
		const mapped = sanitizeSupabaseError(fetchError, "Unable to locate expense.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	if (!existing) {
		return auth.json({ error: "Expense not found." }, 404);
	}

	if (existing.linked_commitment_id) {
		return auth.json(
			{
				error:
					"This expense is linked to a paid commitment. Reverse the commitment payment in Budget to unlink or delete it.",
				linkedCommitmentId: existing.linked_commitment_id,
			},
			409,
		);
	}

	const { error } = await auth.supabase
		.from("expenses")
		.delete()
		.eq("id", id)
		.eq("user_id", auth.user.id);

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to delete expense.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ ok: true, id });
}
