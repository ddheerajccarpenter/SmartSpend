import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

const changeEmailSchema = z.object({
	newEmail: z.string().trim().email("Enter a valid email address.").max(254),
	currentPassword: z.string().max(200).optional(),
});

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		strictAuth: true,
		rateLimitScope: "account_sensitive",
		op: "account.email",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = changeEmailSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid email address." }, 400);
	}

	const strictUser = auth.strictUser;
	if (!strictUser) {
		return auth.json({ error: "Authentication required." }, 401);
	}

	if (strictUser.email && strictUser.email.toLowerCase() === parsed.data.newEmail.toLowerCase()) {
		return auth.json({ error: "Enter a different email address than your current one." }, 400);
	}

	if (strictUser.providers.includes("email") && strictUser.email) {
		if (!parsed.data.currentPassword) {
			return auth.json({ error: "Enter your current password to verify an email change." }, 400);
		}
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

	const origin = new URL(request.url).origin;
	const { error } = await auth.supabase.auth.updateUser(
		{ email: parsed.data.newEmail },
		{ emailRedirectTo: `${origin}/auth/callback?next=/settings` },
	);
	if (error) {
		return auth.json({ error: error.message || "Unable to initiate email change." }, 400);
	}

	return auth.json({
		ok: true,
		message: "Confirmation links sent. Verify your new email address to finish changing it.",
	});
}
