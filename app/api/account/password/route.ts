import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

const changePasswordSchema = z.object({
	currentPassword: z.string().min(1, "Enter your current password.").max(200),
	newPassword: z
		.string()
		.min(8, "New password must be at least 8 characters.")
		.max(128, "New password is too long."),
});

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		strictAuth: true,
		rateLimitScope: "account_sensitive",
		op: "account.password",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = changePasswordSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid password input." }, 400);
	}

	const strictUser = auth.strictUser;
	if (!strictUser?.email) {
		return auth.json({ error: "Password updates require an email address on your account." }, 400);
	}

	if (strictUser.providers.includes("email")) {
		const pub = getSupabasePublicEnv();
		if (!pub.configured) {
			return auth.json({ error: "Authentication service unavailable." }, 503);
		}
		const verifier = createClient(pub.url, pub.publishableKey, {
			auth: { persistSession: false, autoRefreshToken: false },
		});
		const { error: verifyErr } = await verifier.auth.signInWithPassword({
			email: strictUser.email,
			password: parsed.data.currentPassword,
		});
		if (verifyErr) {
			return auth.json({ error: "Current password is incorrect.", code: "invalid_reauth" }, 403);
		}
	}

	const { error } = await auth.supabase.auth.updateUser({
		password: parsed.data.newPassword,
	});
	if (error) {
		return auth.json({ error: error.message || "Unable to update password." }, 400);
	}

	return auth.json({ ok: true, message: "Password updated successfully." });
}
