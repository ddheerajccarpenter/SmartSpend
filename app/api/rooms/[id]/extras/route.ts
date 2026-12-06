import { z } from "zod";
import { CATEGORY_NAMES } from "@/lib/finance/categories";
import { isoDateSchema, positiveMinorSchema, uuidSchema } from "@/lib/finance/schemas";
import { addRoomExtraItem, RoomError } from "@/lib/rooms/store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const extrasSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("comment"),
		expenseId: z.string().uuid(),
		body: z.string().trim().min(1).max(300),
	}),
	z.object({
		kind: z.literal("recurring"),
		name: z.string().trim().min(1).max(120),
		amountMinor: positiveMinorSchema,
		category: z.enum(CATEGORY_NAMES).default("Bills"),
		frequency: z.enum(["weekly", "monthly", "yearly"]).default("monthly"),
		nextDueDate: isoDateSchema,
	}),
	z.object({
		kind: z.literal("shopping"),
		name: z.string().trim().min(1).max(120),
		estimatedMinor: positiveMinorSchema.nullable().optional(),
		linkedSettlementId: z.string().uuid().nullable().optional(),
	}),
	z.object({
		kind: z.literal("toggle_shopping"),
		itemId: z.string().uuid(),
	}),
]);

export async function POST(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.extras.post",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => null);
	const parsed = extrasSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid input." }, 400);
	}

	try {
		const view = await addRoomExtraItem({
			roomId: id,
			actorUserId: auth.user.id,
			...parsed.data,
		});
		return auth.json(view);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to save Room item." }, 500);
	}
}
