import { siteOrigin } from "@/lib/site";
export function GET(request: Request) {
	const origin = siteOrigin() || new URL(request.url).origin;
	return new Response(
		`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /auth/callback\nSitemap: ${origin}/sitemap.xml\n`,
		{ headers: { "Content-Type": "text/plain; charset=utf-8" } },
	);
}
