import { z } from "zod";
import { uuidSchema } from "@/lib/finance/schemas";
import { manageRoomMembership, RoomError } from "@/lib/rooms/store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const patchMemberSchema = z.discriminatedUnion("action", [
	z.object({
		action: z.literal("leave"),
	}),
	z.object({
		action: z.literal("set_role"),
		targetUserId: z.string().uuid(),
		newRole: z.enum(["admin", "member"]),
	}),
]);

const removeMemberSchema = z.object({
	targetUserId: z.string().uuid(),
});

export async function PATCH(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.members.patch",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => null);
	const parsed = patchMemberSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid member action." }, 400);
	}

	try {
		const res = await manageRoomMembership({
			roomId: id,
			actorUserId: auth.user.id,
			action: parsed.data.action,
			targetUserId: parsed.data.action === "set_role" ? parsed.data.targetUserId : undefined,
			newRole: parsed.data.action === "set_role" ? parsed.data.newRole : undefined,
		});
		return auth.json(res);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to update membership." }, 500);
	}
}

export async function DELETE(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.members.remove",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => null);
	const parsed = removeMemberSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: "Provide targetUserId." }, 400);
	}

	try {
		const res = await manageRoomMembership({
			roomId: id,
			actorUserId: auth.user.id,
			action: "remove_member",
			targetUserId: parsed.data.targetUserId,
		});
		return auth.json(res);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to remove member." }, 500);
	}
}
