import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getRequestId, logOperation, sanitizeDiagnosticCode } from "@/lib/observability";
import { enforceDistributedRateLimit, type RateLimitScope } from "@/lib/security/rate-limit";
import {
	createRouteHandlerSupabaseClient,
	getVerifiedUserIdentity,
	getVerifiedUserStrict,
	type StrictVerifiedUserIdentity,
	type VerifiedUserIdentity,
} from "./server";

export type AuthenticatedRouteContext = {
	supabase: SupabaseClient;
	user: VerifiedUserIdentity;
	strictUser?: StrictVerifiedUserIdentity;
	requestId: string;
	json: (body: unknown, status?: number, extraHeaders?: Record<string, string>) => NextResponse;
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isSameOriginRequest(request: Request): boolean {
	const targetOrigin = new URL(request.url).origin;
	const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
	if (fetchSite && fetchSite === "cross-site") {
		return false;
	}
	const origin = request.headers.get("origin");
	if (origin) {
		return origin === targetOrigin;
	}
	const referer = request.headers.get("referer");
	if (referer) {
		try {
			return new URL(referer).origin === targetOrigin;
		} catch {
			return false;
		}
	}
	return true;
}

export type RequireAuthOptions = {
	strictAuth?: boolean;
	rateLimitScope?: RateLimitScope;
	op?: string;
};

export async function requireAuthenticatedRoute(
	request: Request,
	options: RequireAuthOptions = {},
): Promise<AuthenticatedRouteContext | NextResponse> {
	const startedAt = Date.now();
	const requestId = getRequestId(request);
	const opName = options.op ?? new URL(request.url).pathname;

	const { supabase, applyCookies } = createRouteHandlerSupabaseClient(request);

	const json = (
		body: unknown,
		status = 200,
		extraHeaders?: Record<string, string>,
	): NextResponse => {
		const res = applyCookies(NextResponse.json(body, { status }));
		res.headers.set("x-request-id", requestId);
		res.headers.set("X-Content-Type-Options", "nosniff");
		if (extraHeaders) {
			for (const [k, v] of Object.entries(extraHeaders)) {
				res.headers.set(k, v);
			}
		}
		const errObj = body && typeof body === "object" ? (body as { code?: unknown }) : null;
		logOperation({
			requestId,
			op: opName,
			status,
			durationMs: Date.now() - startedAt,
			code: sanitizeDiagnosticCode(errObj?.code),
		});
		return res;
	};

	if (MUTATING_METHODS.has(request.method.toUpperCase()) && !isSameOriginRequest(request)) {
		return json({ error: "Cross-origin requests are not allowed.", code: "csrf_origin" }, 403);
	}

	if (!supabase) {
		return json(
			{ error: "Storage and authentication service is not configured.", code: "db_unconfigured" },
			503,
		);
	}

	let user: VerifiedUserIdentity | null = null;
	let strictUser: StrictVerifiedUserIdentity | undefined;

	if (options.strictAuth) {
		const verified = await getVerifiedUserStrict(supabase);
		if (verified) {
			user = verified;
			strictUser = verified;
		}
	} else {
		user = await getVerifiedUserIdentity(supabase);
	}

	if (!user) {
		return json({ error: "Authentication required.", code: "auth_required" }, 401);
	}

	if (options.rateLimitScope) {
		const limit = await enforceDistributedRateLimit(user.id, options.rateLimitScope);
		if (!limit.allowed) {
			return json(
				{
					error: limit.reason ?? `Too many requests. Try again in ${limit.retryAfterSeconds}s.`,
					code: "rate_limited",
					retryAfterSeconds: limit.retryAfterSeconds,
				},
				429,
				{
					"Retry-After": String(limit.retryAfterSeconds),
				},
			);
		}
	}

	return { supabase, user, strictUser, requestId, json };
}

type PostgrestLikeError = {
	code?: string;
	message?: string;
};

export function sanitizeSupabaseError(
	error: unknown,
	fallback: string,
): {
	message: string;
	status: number;
} {
	const err = (error && typeof error === "object" ? error : {}) as PostgrestLikeError;
	const code = err.code ?? "";
	const rawMessage = err.message ?? "";

	if (code === "42501" || /permission denied|row-level security/i.test(rawMessage)) {
		return { message: "You do not have permission to perform this action.", status: 403 };
	}
	if (code === "P0002" || /not found/i.test(rawMessage)) {
		return { message: "Requested record was not found.", status: 404 };
	}
	if (code === "23505") {
		return { message: "A conflicting record already exists.", status: 409 };
	}
	if (code === "23514" || code === "23503") {
		if (/paid commitment|linked/i.test(rawMessage)) {
			return { message: rawMessage, status: 409 };
		}
		if (/already marked as paid|already linked/i.test(rawMessage)) {
			return { message: rawMessage, status: 409 };
		}
		if (/amount must match/i.test(rawMessage)) {
			return { message: rawMessage, status: 400 };
		}
		return { message: "Input violated a financial integrity constraint.", status: 400 };
	}
	if (code === "42P01" || code === "PGRST205") {
		return {
			message: "Database tables are not initialized yet. Execute sql/first.sql and sql/second.sql.",
			status: 503,
		};
	}

	return { message: fallback, status: 500 };
}
