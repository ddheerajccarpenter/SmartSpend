import { DEFAULT_TIMEZONE, getTodayDateInTimeZone } from "@/lib/finance/dates";
import { GeminiRequestError, parseNaturalLanguageExpense } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { checkGeminiRateLimit } from "@/lib/gemini/rate-limit";
import { parseExpenseRequestSchema } from "@/lib/gemini/schemas";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	const limit = checkGeminiRateLimit(auth.user.id);
	if (!limit.allowed) {
		return auth.json(
			{ error: `Too many requests. Please try again in ${limit.retryAfterSeconds}s.` },
			429,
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

	const { data: profile } = await auth.supabase
		.from("profiles")
		.select("currency, timezone")
		.eq("id", auth.user.id)
		.maybeSingle();

	const timeZone =
		profile && typeof profile.timezone === "string" ? profile.timezone : DEFAULT_TIMEZONE;
	const currency = profile && typeof profile.currency === "string" ? profile.currency : "INR";
	const todayDate = parsed.data.defaultDate ?? getTodayDateInTimeZone(timeZone);

	try {
		const result = await parseNaturalLanguageExpense(getGeminiServerConfig(), {
			text: parsed.data.text,
			audioBase64: parsed.data.audioBase64,
			audioMimeType: parsed.data.audioMimeType,
			todayDate,
			currency,
			timeZone,
		});
		return auth.json({ result });
	} catch (err) {
		if (err instanceof GeminiRequestError) {
			return auth.json({ error: err.message }, err.status);
		}
		return auth.json({ error: "Unable to parse expense note." }, 500);
	}
}
