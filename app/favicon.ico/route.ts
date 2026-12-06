const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="18" fill="#171717"/>
  <rect x="15" y="21" width="34" height="24" rx="6" fill="none" stroke="#fafaf8" stroke-width="3.2"/>
  <path d="M35 30h14v6H35a3 3 0 0 1 0-6z" fill="#fafaf8"/>
</svg>`;

export async function GET() {
	return new Response(ICON_SVG, {
		status: 200,
		headers: {
			"Content-Type": "image/svg+xml; charset=utf-8",
			"Cache-Control": "public, max-age=604800, immutable",
		},
	});
}
