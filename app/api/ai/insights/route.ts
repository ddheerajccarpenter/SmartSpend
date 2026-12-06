import {
	buildGroundedFinancialContext,
	loadFinancialSummaryForUser,
} from "@/lib/finance/summary-server";
import {
	GeminiRequestError,
	answerSmartSpendQuestion,
	generateGroundedObservations,
} from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { checkGeminiRateLimit } from "@/lib/gemini/rate-limit";
import { insightsRequestSchema } from "@/lib/gemini/schemas";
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

	const parsed = insightsRequestSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid request." }, 400);
	}

	const summaryResult = await loadFinancialSummaryForUser(
		auth.supabase,
		auth.user,
		parsed.data.periodMonth ?? null,
	);
	if ("error" in summaryResult) {
		return auth.json({ error: summaryResult.error }, summaryResult.status);
	}

	const context = buildGroundedFinancialContext(summaryResult.data);
	const geminiConfig = getGeminiServerConfig();

	try {
		if (parsed.data.mode === "observations") {
			if (!summaryResult.data.monthExpenses.length)
				return auth.json({ error: "No expenses this month." }, 422);
			const observations = await generateGroundedObservations(geminiConfig, context);
			return auth.json({ mode: "observations", ...observations });
		}

		const reply = await answerSmartSpendQuestion(geminiConfig, parsed.data.question ?? "", context);
		return auth.json({ mode: "ask", ...reply });
	} catch (err) {
		if (err instanceof GeminiRequestError) {
			return auth.json({ error: err.message }, err.status);
		}
		return auth.json({ error: "Unable to generate AI insights." }, 500);
	}
}
