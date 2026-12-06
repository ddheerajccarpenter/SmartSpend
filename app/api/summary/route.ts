import { loadFinancialSummaryForUser } from "@/lib/finance/summary-server";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	const url = new URL(request.url);
	const result = await loadFinancialSummaryForUser(
		auth.supabase,
		auth.user,
		url.searchParams.get("month"),
	);

	if ("error" in result) {
		return auth.json({ error: result.error }, result.status);
	}

	return auth.json(result.data);
}
