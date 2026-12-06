import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/finance/schemas";
import { getRequestId } from "@/lib/observability";
import { createMiddlewareSupabaseClient, getVerifiedUserIdentity } from "@/lib/supabase/server";

const PROTECTED_PREFIXES = [
	"/home",
	"/activity",
	"/budget",
	"/rooms",
	"/insights",
	"/settings",
] as const;

const CONTENT_SECURITY_POLICY = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob: https:",
	"font-src 'self' data:",
	"media-src 'self' blob:",
	"connect-src 'self' https://*.supabase.co wss://*.supabase.co",
	"frame-ancestors 'none'",
	"base-uri 'self'",
	"form-action 'self'",
	"object-src 'none'",
].join("; ");

function applySecurityHeaders(response: NextResponse, requestId: string): NextResponse {
	response.headers.set("x-request-id", requestId);
	response.headers.set("X-Content-Type-Options", "nosniff");
	response.headers.set("X-Frame-Options", "DENY");
	response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
	response.headers.set("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)");
	response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
	response.headers.set("Content-Security-Policy", CONTENT_SECURITY_POLICY);
	return response;
}

function isProtectedPath(pathname: string): boolean {
	return PROTECTED_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
	);
}

export async function proxy(request: NextRequest) {
	const requestId = getRequestId(request);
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
		return applySecurityHeaders(applyHeadersTo(NextResponse.redirect(loginUrl)), requestId);
	}

	if (pathname === "/auth" && user) {
		const safeNext = sanitizeRedirectPath(request.nextUrl.searchParams.get("next"), "/home");
		const destUrl = request.nextUrl.clone();
		const parsed = new URL(safeNext, request.url);
		destUrl.pathname = parsed.pathname;
		destUrl.search = parsed.search;
		return applySecurityHeaders(applyHeadersTo(NextResponse.redirect(destUrl)), requestId);
	}

	return applySecurityHeaders(getResponse(), requestId);
}

export const config = {
	matcher: [
		"/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
	],
};
