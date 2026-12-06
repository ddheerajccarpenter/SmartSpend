import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/finance/schemas";
import { createMiddlewareSupabaseClient, getVerifiedUserIdentity } from "@/lib/supabase/server";

const PROTECTED_PREFIXES = ["/home", "/activity", "/budget", "/insights", "/settings"] as const;

function isProtectedPath(pathname: string): boolean {
	return PROTECTED_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
	);
}

export async function proxy(request: NextRequest) {
	const { supabase, getResponse, applyHeadersTo } = createMiddlewareSupabaseClient(request);
	const pathname = request.nextUrl.pathname;

	const user = await getVerifiedUserIdentity(supabase);

	if (isProtectedPath(pathname) && !user) {
		const target = `${pathname}${request.nextUrl.search}`;
		const safeNext = sanitizeRedirectPath(target, "/home");
		const loginUrl = request.nextUrl.clone();
		loginUrl.pathname = "/auth";
		loginUrl.search = "";
		loginUrl.searchParams.set("next", safeNext);
		return applyHeadersTo(NextResponse.redirect(loginUrl));
	}

	if (pathname === "/auth" && user) {
		const safeNext = sanitizeRedirectPath(request.nextUrl.searchParams.get("next"), "/home");
		const destUrl = request.nextUrl.clone();
		const parsed = new URL(safeNext, request.url);
		destUrl.pathname = parsed.pathname;
		destUrl.search = parsed.search;
		return applyHeadersTo(NextResponse.redirect(destUrl));
	}

	return getResponse();
}

export const config = {
	matcher: [
		"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
	],
};
