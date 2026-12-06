import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import {
	createRouteHandlerSupabaseClient,
	getVerifiedUserIdentity,
	type VerifiedUserIdentity,
} from "./server";

export type AuthenticatedRouteContext = {
	supabase: SupabaseClient;
	user: VerifiedUserIdentity;
	json: (body: unknown, status?: number) => NextResponse;
};

export async function requireAuthenticatedRoute(
	request: Request,
): Promise<AuthenticatedRouteContext | NextResponse> {
	const { supabase, applyCookies } = createRouteHandlerSupabaseClient(request);

	const json = (body: unknown, status = 200): NextResponse => {
		return applyCookies(NextResponse.json(body, { status }));
	};

	if (!supabase) {
		return json({ error: "Supabase is not configured in this environment." }, 503);
	}

	const user = await getVerifiedUserIdentity(supabase);
	if (!user) {
		return json({ error: "Authentication required." }, 401);
	}

	return { supabase, user, json };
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
	if (code === "42P01") {
		return {
			message: "Database tables are not initialized yet. Execute sql/first.sql and sql/second.sql.",
			status: 503,
		};
	}

	return { message: fallback, status: 500 };
}
