import { z } from "zod";
import { categorySchema, isoDateSchema, positiveMinorSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";

const importRowSchema = z.object({
	amountMinor: positiveMinorSchema,
	description: z.string().trim().max(240).default(""),
	category: categorySchema,
	expenseDate: isoDateSchema,
});

const importPayloadSchema = z.object({
	rows: z.array(importRowSchema).min(1).max(100),
});

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "expenses.import",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = importPayloadSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Check imported rows (max 100 per batch)." },
			400,
		);
	}

	const inserts = parsed.data.rows.map((row) => ({
		user_id: auth.user.id,
		amount_minor: row.amountMinor,
		description: row.description,
		category: row.category,
		expense_date: row.expenseDate,
		source: "manual" as const,
	}));

	const { data, error } = await auth.supabase.from("expenses").insert(inserts).select("id");
	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to import expenses.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ ok: true, importedCount: data?.length ?? inserts.length }, 201);
}
