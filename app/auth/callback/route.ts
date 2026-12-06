import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/finance/schemas";
import {
	createRouteHandlerSupabaseClient,
	ensureUserProfile,
	getVerifiedUserIdentity,
} from "@/lib/supabase/server";

export async function GET(request: Request) {
	const requestUrl = new URL(request.url);
	const code = requestUrl.searchParams.get("code");
	const oauthError = requestUrl.searchParams.get("error");
	const safeNext = sanitizeRedirectPath(requestUrl.searchParams.get("next"), "/home");

	const buildRedirect = (pathWithQuery: string) => {
		const target = new URL(pathWithQuery, requestUrl.origin);
		return NextResponse.redirect(target);
	};

	if (oauthError || !code) {
		return buildRedirect("/auth?error=oauth_cancelled");
	}

	const { supabase, applyCookies } = createRouteHandlerSupabaseClient(request);
	if (!supabase) {
		return buildRedirect("/auth?error=supabase_unconfigured");
	}

	const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
	if (exchangeError) {
		return applyCookies(buildRedirect("/auth?error=oauth_exchange_failed"));
	}

	const user = await getVerifiedUserIdentity(supabase);
	if (!user) {
		return applyCookies(buildRedirect("/auth?error=unverified_session"));
	}

	await ensureUserProfile(supabase, user);

	return applyCookies(buildRedirect(safeNext));
}
