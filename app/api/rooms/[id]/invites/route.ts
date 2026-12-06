import { z } from "zod";
import { uuidSchema } from "@/lib/finance/schemas";
import { createRoomInvitation, revokeRoomInvitation, RoomError } from "@/lib/rooms/store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const createInviteSchema = z.object({
	expiresInHours: z.number().int().min(1).max(336).default(72),
	maxUses: z.number().int().min(1).max(50).default(10),
});

const revokeInviteSchema = z.object({
	inviteId: z.string().uuid(),
});

export async function POST(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "account_sensitive",
		op: "rooms.invites.create",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => ({}));
	const parsed = createInviteSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: "Invalid invitation options." }, 400);
	}

	try {
		const created = await createRoomInvitation({
			roomId: id,
			actorUserId: auth.user.id,
			expiresInHours: parsed.data.expiresInHours,
			maxUses: parsed.data.maxUses,
		});
		const origin = new URL(request.url).origin;
		return auth.json(
			{
				...created,
				inviteUrl: `${origin}/rooms?invite=${encodeURIComponent(created.inviteCode)}`,
			},
			201,
		);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to create invitation." }, 500);
	}
}

export async function DELETE(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "account_sensitive",
		op: "rooms.invites.revoke",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => null);
	const parsed = revokeInviteSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: "Provide an invitation ID to revoke." }, 400);
	}

	try {
		const view = await revokeRoomInvitation({
			roomId: id,
			actorUserId: auth.user.id,
			inviteId: parsed.data.inviteId,
		});
		return auth.json(view);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to revoke invitation." }, 500);
	}
}
