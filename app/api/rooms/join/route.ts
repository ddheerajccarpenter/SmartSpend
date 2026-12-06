import { z } from "zod";
import { normalizeInviteCodeInput, resolveAndJoinInvite, RoomError } from "@/lib/rooms/store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";

const joinSchema = z.object({
	code: z.string().trim().min(6, "Enter a valid invite code or link.").max(500),
	action: z.enum(["preview", "accept"]).default("accept"),
});

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "account_sensitive",
		op: "rooms.join",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = joinSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid invite." }, 400);
	}

	await ensureUserProfile(auth.supabase, auth.user);
	const { data: profile } = await auth.supabase
		.from("profiles")
		.select("display_name")
		.eq("id", auth.user.id)
		.maybeSingle();

	const userLabel =
		(profile && typeof profile.display_name === "string" && profile.display_name.trim()) ||
		auth.user.displayName ||
		"Member";

	try {
		const secret = normalizeInviteCodeInput(parsed.data.code);
		const result = await resolveAndJoinInvite({
			inviteSecret: secret,
			userId: auth.user.id,
			userLabel,
			action: parsed.data.action,
		});
		return auth.json(result);
	} catch (err) {
		if (err instanceof RoomError) {
			return auth.json({ error: err.message }, err.status);
		}
		return auth.json({ error: "Unable to process Room invitation." }, 500);
	}
}
