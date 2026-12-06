import {
	loadFinancialSummaryForUser,
	buildGroundedFinancialContext,
} from "@/lib/finance/summary-server";
import { GeminiRequestError } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { insightsRequestSchema } from "@/lib/gemini/schemas";
import {
	answerQuestionWithTools,
	generateWeeklyObservationsWithFallback,
} from "@/lib/gemini/tools";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import {
	appendUserChatTurns,
	clearUserChatHistory,
	getUserChatHistory,
	getUserPreferences,
	getUserRecurringRules,
	getUserSavingsGoals,
	getWeeklyInsightSnapshot,
	saveWeeklyInsightSnapshot,
	type StoredChatTurn,
	type WeeklyInsightSnapshot,
} from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

const INSIGHT_PROMPT_VERSION = "v2";
const GENERATING_LOCK_TTL_MS = 25_000;

function makeTurnId(prefix: string): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return `${prefix}-${crypto.randomUUID()}`;
	}
	return `${prefix}-${Date.now()}`;
}

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "ai.insights.get" });
	if (auth instanceof Response) return auth;

	const url = new URL(request.url);
	const periodMonth = url.searchParams.get("month");

	const summaryResult = await loadFinancialSummaryForUser(auth.supabase, auth.user, periodMonth);
	if ("error" in summaryResult) {
		return auth.json({ error: summaryResult.error }, summaryResult.status);
	}

	const weekKey = `${summaryResult.data.weekRange.start}..${summaryResult.data.weekRange.end}`;
	const [snapshot, preferences, chatHistory] = await Promise.all([
		getWeeklyInsightSnapshot(auth.user.id, weekKey, INSIGHT_PROMPT_VERSION),
		getUserPreferences(auth.user.id),
		getUserChatHistory(auth.user.id),
	]);

	return auth.json({
		weekKey,
		snapshot: snapshot && snapshot.status === "ready" ? { ...snapshot, cached: true } : null,
		chatHistory: preferences.aiHistoryRetention ? chatHistory : [],
		aiHistoryRetention: preferences.aiHistoryRetention,
	});
}

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "ai.insights.post" });
	if (auth instanceof Response) return auth;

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

	const [preferences, recurring, goals] = await Promise.all([
		getUserPreferences(auth.user.id),
		getUserRecurringRules(auth.user.id),
		getUserSavingsGoals(auth.user.id),
	]);
	const context = buildGroundedFinancialContext(summaryResult.data, { recurring, goals });
	const geminiConfig = getGeminiServerConfig();

	if (parsed.data.mode === "observations") {
		if (!summaryResult.data.monthExpenses.length) {
			return auth.json({ error: "No expenses this month.", status: "empty" }, 422);
		}

		const weekKey = `${summaryResult.data.weekRange.start}..${summaryResult.data.weekRange.end}`;
		const existing = await getWeeklyInsightSnapshot(auth.user.id, weekKey, INSIGHT_PROMPT_VERSION);

		if (existing && existing.status === "ready" && !parsed.data.refresh) {
			return auth.json({
				mode: "observations",
				headline: existing.headline,
				observations: existing.observations,
				createdAt: existing.createdAt,
				dataCutoffAt: existing.dataCutoffAt,
				periodStart: existing.periodStart,
				periodEnd: existing.periodEnd,
				cached: true,
			});
		}

		if (
			existing &&
			existing.status === "generating" &&
			Date.now() - Date.parse(existing.createdAt) < GENERATING_LOCK_TTL_MS
		) {
			return auth.json(
				{ error: "Weekly insights are already being prepared. Refresh in a few seconds." },
				409,
			);
		}

		if (parsed.data.refresh) {
			const refreshLimit = await enforceDistributedRateLimit(auth.user.id, "insight_refresh");
			if (!refreshLimit.allowed) {
				return auth.json(
					{
						error: refreshLimit.reason ?? "Manual insight refresh limit reached.",
						retryAfterSeconds: refreshLimit.retryAfterSeconds,
					},
					429,
					{ "Retry-After": String(refreshLimit.retryAfterSeconds) },
				);
			}
		}

		const nowIso = new Date().toISOString();
		const claimSnapshot: WeeklyInsightSnapshot = {
			weekKey,
			periodStart: summaryResult.data.weekRange.start,
			periodEnd: summaryResult.data.weekRange.end,
			promptVersion: INSIGHT_PROMPT_VERSION,
			status: "generating",
			createdAt: nowIso,
			dataCutoffAt: nowIso,
			headline: "",
			observations: [],
		};
		await saveWeeklyInsightSnapshot(auth.user.id, claimSnapshot);

		try {
			const { output, usedFallback } = await generateWeeklyObservationsWithFallback(
				geminiConfig,
				summaryResult.data,
				context,
			);

			const readySnapshot: WeeklyInsightSnapshot = {
				weekKey,
				periodStart: summaryResult.data.weekRange.start,
				periodEnd: summaryResult.data.weekRange.end,
				promptVersion: INSIGHT_PROMPT_VERSION,
				status: usedFallback ? "error" : "ready",
				createdAt: nowIso,
				dataCutoffAt: nowIso,
				headline: output.headline,
				observations: output.observations,
			};

			// Only persist successful Gemini generations as a canonical weekly snapshot;
			// transient failures fall back without permanently locking out retry.
			await saveWeeklyInsightSnapshot(auth.user.id, readySnapshot);

			return auth.json({
				mode: "observations",
				headline: output.headline,
				observations: output.observations,
				createdAt: nowIso,
				dataCutoffAt: nowIso,
				periodStart: readySnapshot.periodStart,
				periodEnd: readySnapshot.periodEnd,
				cached: false,
				fallbackUsed: usedFallback,
			});
		} catch (err) {
			await saveWeeklyInsightSnapshot(auth.user.id, {
				...claimSnapshot,
				status: "error",
				errorMessage: err instanceof Error ? err.message.slice(0, 200) : "Generation failed.",
			});
			if (err instanceof GeminiRequestError) {
				return auth.json({ error: err.message }, err.status);
			}
			return auth.json({ error: "Unable to generate AI insights." }, 500);
		}
	}

	const chatLimit = await enforceDistributedRateLimit(auth.user.id, "ai_chat");
	if (!chatLimit.allowed) {
		return auth.json(
			{
				error:
					chatLimit.reason ??
					`Too many requests. Please try again in ${chatLimit.retryAfterSeconds}s.`,
				retryAfterSeconds: chatLimit.retryAfterSeconds,
			},
			429,
			{ "Retry-After": String(chatLimit.retryAfterSeconds) },
		);
	}

	try {
		const questionText = parsed.data.question ?? "";
		const { output, deterministic } = await answerQuestionWithTools(
			geminiConfig,
			questionText,
			summaryResult.data,
			context,
			recurring,
			goals,
		);

		const nowIso = new Date().toISOString();
		const userTurn: StoredChatTurn = {
			id: makeTurnId("user"),
			role: "user",
			content: questionText,
			createdAt: nowIso,
		};
		const assistantTurn: StoredChatTurn = {
			id: makeTurnId("assistant"),
			role: "assistant",
			content: output.answer,
			highlights: output.highlights,
			createdAt: nowIso,
		};

		if (preferences.aiHistoryRetention) {
			await appendUserChatTurns(auth.user.id, [userTurn, assistantTurn]);
		}

		return auth.json({
			mode: "ask",
			...output,
			deterministic,
		});
	} catch (err) {
		if (err instanceof GeminiRequestError) {
			return auth.json({ error: err.message }, err.status);
		}
		return auth.json({ error: "Unable to answer that question right now." }, 500);
	}
}

export async function DELETE(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "ai.insights.clear" });
	if (auth instanceof Response) return auth;

	await clearUserChatHistory(auth.user.id);
	return auth.json({ ok: true, cleared: true });
}
