import { updateCommitmentSchema, uuidSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import type { CommitmentRow } from "@/lib/supabase/types";

type RouteParams = {
	params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "commitments.update",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid commitment ID." }, 400);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = updateCommitmentSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Invalid commitment update." },
			400,
		);
	}

	const { data: existing, error: fetchError } = await auth.supabase
		.from("commitments")
		.select("*")
		.eq("id", id)
		.eq("user_id", auth.user.id)
		.maybeSingle();

	if (fetchError) {
		const mapped = sanitizeSupabaseError(fetchError, "Unable to locate commitment.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	if (!existing) {
		return auth.json({ error: "Commitment not found." }, 404);
	}

	const row = existing as CommitmentRow;
	if (
		row.status === "paid" &&
		parsed.data.amountMinor !== undefined &&
		parsed.data.amountMinor !== row.amount_minor
	) {
		return auth.json(
			{
				error: "Reverse this paid commitment before modifying its amount.",
			},
			409,
		);
	}

	const updateFields: Record<string, unknown> = {};
	if (parsed.data.name !== undefined) updateFields.name = parsed.data.name;
	if (parsed.data.amountMinor !== undefined) updateFields.amount_minor = parsed.data.amountMinor;
	if (parsed.data.category !== undefined) updateFields.category = parsed.data.category;
	if (parsed.data.dueDate !== undefined) updateFields.due_date = parsed.data.dueDate;

	const { data, error } = await auth.supabase
		.from("commitments")
		.update(updateFields)
		.eq("id", id)
		.eq("user_id", auth.user.id)
		.select("*")
		.single();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to update commitment.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ commitment: data });
}

export async function DELETE(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "commitments.delete",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid commitment ID." }, 400);
	}

	const { data: existing, error: fetchError } = await auth.supabase
		.from("commitments")
		.select("id, status")
		.eq("id", id)
		.eq("user_id", auth.user.id)
		.maybeSingle();

	if (fetchError) {
		const mapped = sanitizeSupabaseError(fetchError, "Unable to locate commitment.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	if (!existing) {
		return auth.json({ error: "Commitment not found." }, 404);
	}

	if (existing.status === "paid") {
		return auth.json(
			{ error: "Reverse the commitment payment before deleting this commitment." },
			409,
		);
	}

	const { error } = await auth.supabase
		.from("commitments")
		.delete()
		.eq("id", id)
		.eq("user_id", auth.user.id);

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to delete commitment.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ ok: true, id });
}
