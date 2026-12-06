import { z } from "zod";
import { uuidSchema } from "@/lib/finance/schemas";
import { getAuthorizedRoom, RoomError, updateRoomSettings } from "@/lib/rooms/store";
import { ROOM_SPLIT_METHODS } from "@/lib/rooms/types";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const patchRoomSchema = z.object({
	name: z.string().trim().min(1).max(100).optional(),
	description: z.string().trim().max(300).optional(),
	monthlyBudgetMinor: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
	defaultSplitMethod: z.enum(ROOM_SPLIT_METHODS).optional(),
	requireParticipantApproval: z.boolean().optional(),
	archive: z.boolean().optional(),
	transferOwnershipToUserId: z.string().uuid().optional(),
	autoAcceptForSelf: z.boolean().optional(),
});

export async function GET(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, { op: "rooms.get" });
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	try {
		const view = await getAuthorizedRoom(id, auth.user.id);
		return auth.json(view);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to load Room." }, 500);
	}
}

export async function PATCH(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.patch",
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

	const parsed = patchRoomSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid Room update." }, 400);
	}

	try {
		const view = await updateRoomSettings({
			roomId: id,
			actorUserId: auth.user.id,
			...parsed.data,
		});
		return auth.json(view);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to update Room." }, 500);
	}
}
