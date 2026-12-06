import { z } from "zod";
import { uuidSchema } from "@/lib/finance/schemas";
import { createSharedExpense, respondToExpenseShare, RoomError } from "@/lib/rooms/store";
import { createRoomExpenseSchema } from "@/lib/rooms/types";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const respondShareSchema = z.object({
	expenseId: z.string().uuid(),
	decision: z.enum(["accepted", "disputed"]),
	disputeReason: z.string().trim().max(240).optional(),
});

export async function POST(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.expenses.create",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = createRoomExpenseSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Invalid shared expense input." },
			400,
		);
	}

	try {
		const res = await createSharedExpense({
			roomId: id,
			actorUserId: auth.user.id,
			...parsed.data,
		});
		return auth.json(res, 201);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json(
			{ error: err instanceof Error ? err.message : "Unable to add shared expense." },
			400,
		);
	}
}

export async function PATCH(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.expenses.respond",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => null);
	const parsed = respondShareSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid share response." }, 400);
	}

	try {
		const view = await respondToExpenseShare({
			roomId: id,
			actorUserId: auth.user.id,
			...parsed.data,
		});
		return auth.json(view);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to respond to shared expense." }, 500);
	}
}
