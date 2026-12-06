import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	try {
		await ensureUserProfile(auth.supabase, auth.user);
		const { data, error } = await auth.supabase
			.from("profiles")
			.select("*")
			.eq("id", auth.user.id)
			.single();

		if (error) {
			const mapped = sanitizeSupabaseError(error, "Unable to initialize profile.");
			return auth.json({ error: mapped.message }, mapped.status);
		}
		return auth.json({ profile: data, email: auth.user.email });
	} catch {
		return auth.json({ error: "Unable to initialize profile." }, 500);
	}
}
