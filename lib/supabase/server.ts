import { createServerClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSupabasePublicEnv } from "./env";

export type VerifiedUserIdentity = {
	id: string;
	email: string | null;
	displayName: string;
};

/**
 * Creates a cookie-aware Supabase server client for Server Components and Route Handlers.
 */
export async function createServerSupabaseClient(): Promise<SupabaseClient | null> {
	const env = getSupabasePublicEnv();
	if (!env.configured) return null;

	const cookieStore = await cookies();
	return createServerClient(env.url, env.publishableKey, {
		cookies: {
			getAll() {
				return cookieStore.getAll();
			},
			setAll(cookiesToSet) {
				try {
					for (const { name, value, options } of cookiesToSet) {
						cookieStore.set(name, value, options);
					}
				} catch {
					// Server Components cannot set cookies; proxy.ts handles token refresh writes.
				}
			},
		},
	});
}

/**
 * Creates a request/response-scoped Supabase client for Next.js proxy and OAuth callbacks,
 * preserving refreshed auth cookies and private Cache-Control headers.
 */
export function createMiddlewareSupabaseClient(request: NextRequest): {
	supabase: SupabaseClient | null;
	getResponse: () => NextResponse;
	applyHeadersTo: (target: NextResponse) => NextResponse;
} {
	const env = getSupabasePublicEnv();
	let supabaseResponse = NextResponse.next({ request });
	let cacheHeaders: Record<string, string> = {};

	const applyHeadersTo = (target: NextResponse): NextResponse => {
		for (const cookie of supabaseResponse.cookies.getAll()) {
			target.cookies.set(cookie);
		}
		for (const [key, value] of Object.entries(cacheHeaders)) {
			target.headers.set(key, value);
		}
		return target;
	};

	if (!env.configured) {
		return {
			supabase: null,
			getResponse: () => supabaseResponse,
			applyHeadersTo,
		};
	}

	const supabase = createServerClient(env.url, env.publishableKey, {
		cookies: {
			getAll() {
				return parseCookieHeader(request.headers.get("Cookie") ?? "").map((c) => ({
					name: c.name,
					value: c.value ?? "",
				}));
			},
			setAll(cookiesToSet, headers) {
				for (const { name, value } of cookiesToSet) {
					request.cookies.set(name, value);
				}
				supabaseResponse = NextResponse.next({ request });
				for (const { name, value, options } of cookiesToSet) {
					supabaseResponse.cookies.set(name, value, options);
				}
				cacheHeaders = { ...headers };
				for (const [key, value] of Object.entries(headers)) {
					supabaseResponse.headers.set(key, value);
				}
			},
		},
	});

	return {
		supabase,
		getResponse: () => supabaseResponse,
		applyHeadersTo,
	};
}

/**
 * Creates a Route Handler Supabase client that serializes refreshed cookies onto the final response.
 */
export function createRouteHandlerSupabaseClient(request: Request): {
	supabase: SupabaseClient | null;
	applyCookies: (response: NextResponse) => NextResponse;
} {
	const env = getSupabasePublicEnv();
	const pendingCookies: string[] = [];
	const pendingHeaders: Record<string, string> = {};

	const applyCookies = (response: NextResponse): NextResponse => {
		for (const headerValue of pendingCookies) {
			response.headers.append("Set-Cookie", headerValue);
		}
		for (const [key, value] of Object.entries(pendingHeaders)) {
			response.headers.set(key, value);
		}
		response.headers.set("Cache-Control", "private, no-store, max-age=0");
		return response;
	};

	if (!env.configured) {
		return { supabase: null, applyCookies };
	}

	const supabase = createServerClient(env.url, env.publishableKey, {
		cookies: {
			getAll() {
				return parseCookieHeader(request.headers.get("Cookie") ?? "").map((c) => ({
					name: c.name,
					value: c.value ?? "",
				}));
			},
			setAll(cookiesToSet, headers) {
				for (const { name, value, options } of cookiesToSet) {
					pendingCookies.push(serializeCookieHeader(name, value, options));
				}
				Object.assign(pendingHeaders, headers);
			},
		},
	});

	return { supabase, applyCookies };
}

/**
 * Verifies the authenticated caller on the server via getClaims() (never trusting getSession() alone),
 * falling back to getUser() when an expired access token needs server-side refresh verification.
 */
export async function getVerifiedUserIdentity(
	supabase: SupabaseClient | null,
): Promise<VerifiedUserIdentity | null> {
	if (!supabase) return null;

	const { data, error } = await supabase.auth.getClaims();
	if (!error && data?.claims?.sub) {
		const claims = data.claims as Record<string, unknown>;
		const userId = String(claims.sub);
		const email = typeof claims.email === "string" ? claims.email : null;
		const meta =
			claims.user_metadata && typeof claims.user_metadata === "object"
				? (claims.user_metadata as Record<string, unknown>)
				: null;
		const rawName =
			(meta && typeof meta.full_name === "string" && meta.full_name) ||
			(meta && typeof meta.name === "string" && meta.name) ||
			(email ? email.split("@")[0] : "");

		return {
			id: userId,
			email,
			displayName: rawName.slice(0, 100),
		};
	}

	if (!error) {
		return null;
	}

	const { data: userData, error: userError } = await supabase.auth.getUser();
	if (userError || !userData?.user?.id) {
		return null;
	}

	const u = userData.user;
	const meta =
		u.user_metadata && typeof u.user_metadata === "object"
			? (u.user_metadata as Record<string, unknown>)
			: null;
	const rawName =
		(meta && typeof meta.full_name === "string" && meta.full_name) ||
		(meta && typeof meta.name === "string" && meta.name) ||
		(u.email ? u.email.split("@")[0] : "");

	return {
		id: u.id,
		email: u.email ?? null,
		displayName: rawName.slice(0, 100),
	};
}

export type StrictVerifiedUserIdentity = VerifiedUserIdentity & {
	createdAt: string | null;
	providers: string[];
	emailConfirmed: boolean;
};

/**
 * Verifies the caller directly against Supabase Auth (revoked/signed-out-everywhere
 * tokens fail immediately). Use for password, email, session revocation, export, and deletion.
 */
export async function getVerifiedUserStrict(
	supabase: SupabaseClient | null,
): Promise<StrictVerifiedUserIdentity | null> {
	if (!supabase) return null;
	const { data, error } = await supabase.auth.getUser();
	if (error || !data?.user?.id) return null;

	const u = data.user;
	const meta =
		u.user_metadata && typeof u.user_metadata === "object"
			? (u.user_metadata as Record<string, unknown>)
			: null;
	const rawName =
		(meta && typeof meta.full_name === "string" && meta.full_name) ||
		(meta && typeof meta.name === "string" && meta.name) ||
		(u.email ? u.email.split("@")[0] : "");

	const appMeta =
		u.app_metadata && typeof u.app_metadata === "object"
			? (u.app_metadata as Record<string, unknown>)
			: null;
	const providers = Array.isArray(appMeta?.providers)
		? appMeta.providers.filter((p): p is string => typeof p === "string")
		: typeof appMeta?.provider === "string"
			? [appMeta.provider]
			: [];

	return {
		id: u.id,
		email: u.email ?? null,
		displayName: rawName.slice(0, 100),
		createdAt: u.created_at ?? null,
		providers,
		emailConfirmed: Boolean(u.email_confirmed_at),
	};
}

/**
 * Idempotently initializes the caller's profile row under their own RLS policy.
 */
export async function ensureUserProfile(
	supabase: SupabaseClient,
	user: VerifiedUserIdentity,
): Promise<void> {
	await supabase.from("profiles").upsert(
		{
			id: user.id,
			display_name: user.displayName,
			currency: "INR",
			timezone: "Asia/Kolkata",
		},
		{ onConflict: "id", ignoreDuplicates: true },
	);
}
