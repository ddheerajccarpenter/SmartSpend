import { siteOrigin, publicPages } from "@/lib/site";
export function GET(request: Request) {
	const origin = siteOrigin() || new URL(request.url).origin;
	return new Response(
		'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
			Object.keys(publicPages)
				.map((path) => "<url><loc>" + origin + path + "</loc></url>")
				.join("") +
			"</urlset>",
		{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
	);
}
