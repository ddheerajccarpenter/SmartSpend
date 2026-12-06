import { z } from "zod";
import { positiveMinorSchema, uuidSchema } from "@/lib/finance/schemas";
import { proposeSettlementOffer, RoomError, transitionSettlementOffer } from "@/lib/rooms/store";
import { createSettlementOfferSchema } from "@/lib/rooms/types";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const transitionSchema = z.object({
	offerId: z.string().uuid(),
	action: z.enum(["accept", "reject", "cancel", "submit_fulfillment", "confirm_settle", "dispute"]),
	note: z.string().trim().max(300).optional(),
	creditedValueMinor: positiveMinorSchema.optional(),
	idempotencyKey: z.string().trim().max(120).optional(),
});

export async function POST(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.settlements.propose",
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

	const parsed = createSettlementOfferSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Invalid settlement proposal." },
			400,
		);
	}

	try {
		const res = await proposeSettlementOffer({
			roomId: id,
			debtorUserId: auth.user.id,
			...parsed.data,
		});
		return auth.json(res, 201);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to create settlement proposal." }, 500);
	}
}

export async function PATCH(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.settlements.transition",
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

	const parsed = transitionSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Invalid settlement update." },
			400,
		);
	}

	try {
		const view = await transitionSettlementOffer({
			roomId: id,
			actorUserId: auth.user.id,
			...parsed.data,
		});
		return auth.json(view);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to update settlement offer." }, 500);
	}
}
