import { isValidIanaTimeZone } from "@/lib/finance/preferences";
import { updateProfileSchema } from "@/lib/finance/schemas";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "profile.get" });
	if (auth instanceof Response) return auth;

	await ensureUserProfile(auth.supabase, auth.user);
	const { data, error } = await auth.supabase
		.from("profiles")
		.select("*")
		.eq("id", auth.user.id)
		.single();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to load profile.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ profile: data, email: auth.user.email });
}

export async function PATCH(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "profile.patch" });
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = updateProfileSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid profile input." }, 400);
	}

	if (!isValidIanaTimeZone(parsed.data.timezone)) {
		return auth.json({ error: "Enter a valid IANA timezone." }, 400);
	}

	await ensureUserProfile(auth.supabase, auth.user);

	const { data, error } = await auth.supabase
		.from("profiles")
		.update({
			display_name: parsed.data.displayName,
			timezone: parsed.data.timezone,
		})
		.eq("id", auth.user.id)
		.select("*")
		.single();

	if (error) {
		const mapped = sanitizeSupabaseError(error, "Unable to update profile.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	return auth.json({ profile: data, email: auth.user.email });
}
