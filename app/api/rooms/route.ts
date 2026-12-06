import { uuidSchema } from "@/lib/finance/schemas";
import {
	createRoom,
	listRoomsForUser,
	markUserNotificationsRead,
	RoomError,
} from "@/lib/rooms/store";
import { createRoomSchema } from "@/lib/rooms/types";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "rooms.list" });
	if (auth instanceof Response) return auth;

	const data = await listRoomsForUser(auth.user.id);
	return auth.json(data);
}

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "rooms.create",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = createRoomSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid Room settings." }, 400);
	}

	let ownerLabel = auth.user.displayName || "Owner";
	try {
		await ensureUserProfile(auth.supabase, auth.user);
		const { data: profile } = await auth.supabase
			.from("profiles")
			.select("display_name")
			.eq("id", auth.user.id)
			.maybeSingle();
		if (profile && typeof profile.display_name === "string" && profile.display_name.trim()) {
			ownerLabel = profile.display_name.trim();
		}
	} catch {
		// Profile lookup is non-fatal when creating a Room in KV.
	}

	try {
		const room = await createRoom({
			ownerUserId: auth.user.id,
			ownerLabel,
			name: parsed.data.name,
			description: parsed.data.description,
			roomType: parsed.data.roomType,
			currencyCode: parsed.data.currencyCode,
			monthlyBudgetMinor: parsed.data.monthlyBudgetMinor ?? null,
			defaultSplitMethod: parsed.data.defaultSplitMethod,
			requireParticipantApproval: parsed.data.requireParticipantApproval,
		});
		return auth.json({ room }, 201);
	} catch (err) {
		if (err instanceof RoomError) {
			return auth.json({ error: err.message }, err.status);
		}
		return auth.json({ error: "Unable to create Room." }, 500);
	}
}

export async function PATCH(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "rooms.notifications.read" });
	if (auth instanceof Response) return auth;

	const body = (await request.json().catch(() => ({}))) as {
		markNotificationsRead?: boolean;
		roomId?: string;
	};
	if (body.markNotificationsRead) {
		const notifications = await markUserNotificationsRead(auth.user.id);
		return auth.json({ notifications });
	}
	if (body.roomId && !uuidSchema.safeParse(body.roomId).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}
	return auth.json({ ok: true });
}
