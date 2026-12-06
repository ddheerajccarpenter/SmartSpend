import { z } from "zod";
import { DEFAULT_TIMEZONE, getTodayDateInTimeZone } from "@/lib/finance/dates";
import { GeminiRequestError } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { interpretExpenses } from "@/lib/gemini/expense-batch";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { getUserCategoryRules } from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

const interpretSchema = z.object({
	text: z.string().trim().min(1, "Enter an expense note.").max(500),
});

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	const origin = request.headers.get("origin");
	if (origin && origin !== new URL(request.url).origin) {
		return auth.json({ error: "Invalid origin." }, 403);
	}

	const limit = await enforceDistributedRateLimit(auth.user.id, "ai_parse");
	if (!limit.allowed) {
		return auth.json({ error: limit.reason ?? "Too many requests. Try again in a minute." }, 429, {
			"Retry-After": String(limit.retryAfterSeconds),
		});
	}

	const body = await request.json().catch(() => null);
	const parsed = interpretSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json(
			{ error: parsed.error.issues[0]?.message ?? "Enter an expense of up to 500 characters." },
			400,
		);
	}

	const { data: profile } = await auth.supabase
		.from("profiles")
		.select("timezone")
		.eq("id", auth.user.id)
		.maybeSingle();

	const timeZone =
		profile && typeof profile.timezone === "string" && profile.timezone
			? profile.timezone
			: DEFAULT_TIMEZONE;
	const today = getTodayDateInTimeZone(timeZone);
	const geminiConfig = getGeminiServerConfig();
	const userRules = await getUserCategoryRules(auth.user.id);

	try {
		const items = await interpretExpenses(parsed.data.text, today, geminiConfig, false, userRules);
		return auth.json({
			requiresClarification: false,
			items,
		});
	} catch (err) {
		if (err instanceof GeminiRequestError) {
			try {
				const fallbackItems = await interpretExpenses(
					parsed.data.text,
					today,
					{ ...geminiConfig, configured: false, apiKey: "" },
					false,
					userRules,
				);
				return auth.json({
					requiresClarification: false,
					items: fallbackItems,
				});
			} catch {
				return auth.json({ error: err.message }, err.status);
			}
		}
		return auth.json(
			{
				requiresClarification: true,
				error: err instanceof Error ? err.message : "Could not understand that expense.",
				items: [],
			},
			422,
		);
	}
}
