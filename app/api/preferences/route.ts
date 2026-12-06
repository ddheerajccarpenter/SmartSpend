import { isValidIanaTimeZone, updateUserPreferencesSchema } from "@/lib/finance/preferences";
import { getUserPreferences, saveUserPreferences } from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		strictAuth: true,
		op: "preferences.get",
	});
	if (auth instanceof Response) return auth;

	await ensureUserProfile(auth.supabase, auth.user);
	const [{ data: profile }, preferences] = await Promise.all([
		auth.supabase.from("profiles").select("*").eq("id", auth.user.id).single(),
		getUserPreferences(auth.user.id),
	]);

	return auth.json({
		preferences,
		profile: profile ?? null,
		account: {
			email: auth.strictUser?.email ?? auth.user.email,
			createdAt: auth.strictUser?.createdAt ?? null,
			providers: auth.strictUser?.providers ?? [],
			emailConfirmed: auth.strictUser?.emailConfirmed ?? false,
		},
	});
}

export async function PATCH(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		op: "preferences.patch",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const rawObj = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
	const timezoneCandidate =
		typeof rawObj.timezone === "string" ? rawObj.timezone.trim() : undefined;
	if (timezoneCandidate && !isValidIanaTimeZone(timezoneCandidate)) {
		return auth.json({ error: "Enter a valid IANA timezone (e.g., Asia/Kolkata)." }, 400);
	}

	const displayNameCandidate =
		typeof rawObj.displayName === "string" ? rawObj.displayName.trim().slice(0, 100) : undefined;

	const parsed = updateUserPreferencesSchema.safeParse(rawObj);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid preferences." }, 400);
	}

	if (displayNameCandidate !== undefined || timezoneCandidate !== undefined) {
		await ensureUserProfile(auth.supabase, auth.user);
		const profilePatch: Record<string, unknown> = {};
		if (displayNameCandidate !== undefined) profilePatch.display_name = displayNameCandidate;
		if (timezoneCandidate !== undefined) profilePatch.timezone = timezoneCandidate;
		await auth.supabase.from("profiles").update(profilePatch).eq("id", auth.user.id);
	}

	const preferences = await saveUserPreferences(auth.user.id, parsed.data);
	return auth.json({ preferences });
}
