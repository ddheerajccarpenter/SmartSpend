import { DEFAULT_TIMEZONE, getTodayDateInTimeZone } from "@/lib/finance/dates";
import { GeminiRequestError, parseNaturalLanguageExpense } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { interpretExpenses } from "@/lib/gemini/expense-batch";
import { parseExpenseRequestSchema } from "@/lib/gemini/schemas";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { getUserCategoryRules } from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "ai.parse-expense" });
	if (auth instanceof Response) return auth;

	const limit = await enforceDistributedRateLimit(auth.user.id, "ai_parse");
	if (!limit.allowed) {
		return auth.json(
			{
				error:
					limit.reason ?? `Too many requests. Please try again in ${limit.retryAfterSeconds}s.`,
				retryAfterSeconds: limit.retryAfterSeconds,
			},
			429,
			{ "Retry-After": String(limit.retryAfterSeconds) },
		);
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = parseExpenseRequestSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid expense input." }, 400);
	}

	const [{ data: profile }, userRules] = await Promise.all([
		auth.supabase
			.from("profiles")
			.select("currency, timezone")
			.eq("id", auth.user.id)
			.maybeSingle(),
		getUserCategoryRules(auth.user.id),
	]);

	const timeZone =
		profile && typeof profile.timezone === "string" ? profile.timezone : DEFAULT_TIMEZONE;
	const currency = profile && typeof profile.currency === "string" ? profile.currency : "INR";
	const todayDate = parsed.data.defaultDate ?? getTodayDateInTimeZone(timeZone);
	const geminiConfig = getGeminiServerConfig();

	try {
		const result = await parseNaturalLanguageExpense(geminiConfig, {
			text: parsed.data.text,
			audioBase64: parsed.data.audioBase64,
			audioMimeType: parsed.data.audioMimeType,
			todayDate,
			currency,
			timeZone,
		});
		if (result.status === "ok" && result.description) {
			const lower = result.description.toLowerCase();
			const matchedRule = userRules.find((r) => lower.includes(r.keyword.toLowerCase()));
			if (matchedRule) {
				result.category = matchedRule.category;
			}
		}
		return auth.json({ result });
	} catch (err) {
		if (err instanceof GeminiRequestError && parsed.data.text && !parsed.data.audioBase64) {
			try {
				const rows = await interpretExpenses(
					parsed.data.text,
					todayDate,
					{ ...geminiConfig, configured: false, apiKey: "" },
					false,
					userRules,
				);
				if (rows.length > 0) {
					return auth.json({
						result: {
							status: "ok",
							amountMinor: rows[0].amountMinor,
							description: rows[0].description,
							category: rows[0].category,
							expenseDate: rows[0].expenseDate,
							transcript: null,
							confidence: "medium",
							note: "",
						},
						fallbackUsed: true,
					});
				}
			} catch {
				// Fall through to returning Gemini error below.
			}
		}
		if (err instanceof GeminiRequestError) {
			return auth.json({ error: err.message }, err.status);
		}
		return auth.json({ error: "Unable to parse expense note." }, 500);
	}
}
