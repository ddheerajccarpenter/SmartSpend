import { env as workerEnv } from "cloudflare:workers";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { purgeAllUserState } from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

const deleteAccountSchema = z.object({
	confirmText: z.literal("DELETE", { message: 'Type "DELETE" to confirm account removal.' }),
	currentPassword: z.string().max(200).optional(),
});

function readServerSecret(name: string): string {
	try {
		const cf = workerEnv as unknown as Record<string, unknown> | undefined;
		if (cf && typeof cf[name] === "string" && cf[name].trim()) {
			return cf[name].trim();
		}
	} catch {
		// Fall through to process.env in Node/tests.
	}
	if (typeof process !== "undefined" && typeof process.env?.[name] === "string") {
		return process.env[name].trim();
	}
	return "";
}

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		strictAuth: true,
		rateLimitScope: "account_sensitive",
		op: "account.delete",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = deleteAccountSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Confirmation required." }, 400);
	}

	const strictUser = auth.strictUser;
	if (!strictUser) {
		return auth.json({ error: "Authentication required." }, 401);
	}

	const pub = getSupabasePublicEnv();
	const serviceSecret = readServerSecret("SUPABASE_SECRET_KEY");
	if (!pub.configured || !serviceSecret) {
		return auth.json(
			{
				error: "Account deletion is not configured in this environment.",
				code: "admin_unconfigured",
			},
			503,
		);
	}

	if (strictUser.providers.includes("email") && strictUser.email) {
		if (!parsed.data.currentPassword) {
			return auth.json({ error: "Enter your current password to delete your account." }, 400);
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

	await purgeAllUserState(strictUser.id);
	await auth.supabase.auth.signOut({ scope: "global" }).catch(() => undefined);

	const adminRes = await fetch(
		`${pub.url}/auth/v1/admin/users/${encodeURIComponent(strictUser.id)}`,
		{
			method: "DELETE",
			headers: {
				apikey: serviceSecret,
				Authorization: `Bearer ${serviceSecret}`,
			},
		},
	);

	if (!adminRes.ok) {
		return auth.json({ error: "Unable to complete account deletion right now." }, 502);
	}

	return auth.json({ ok: true, deleted: true });
}
