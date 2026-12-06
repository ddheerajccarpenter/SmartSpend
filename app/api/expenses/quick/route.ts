import { z } from "zod";
import { DEFAULT_TIMEZONE, getTodayDateInTimeZone } from "@/lib/finance/dates";
import { GeminiRequestError } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { type InterpretedExpenseRow, interpretExpenses } from "@/lib/gemini/expense-batch";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { getUserCategoryRules } from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import { ensureUserProfile } from "@/lib/supabase/server";

const input = z.object({
	requestId: z.uuid(),
	retry: z.boolean().optional(),
	text: z.string().trim().min(1).max(500),
	source: z.enum(["ai_text", "ai_voice"]),
});

async function resolveUserTimeZone(
	supabase: Parameters<typeof ensureUserProfile>[0],
	user: Parameters<typeof ensureUserProfile>[1],
): Promise<string> {
	try {
		const profile = await supabase.from("profiles").select("timezone").eq("id", user.id).single();
		if (!profile.error && profile.data && typeof profile.data.timezone === "string") {
			return profile.data.timezone || DEFAULT_TIMEZONE;
		}
		await ensureUserProfile(supabase, user);
	} catch {
		// Fall back to default operating timezone if profile row is missing or being initialized.
	}
	return DEFAULT_TIMEZONE;
}

async function handle(request: Request, undo: boolean) {
	const origin = request.headers.get("origin");
	if (origin && origin !== new URL(request.url).origin)
		return Response.json({ error: "Invalid origin." }, { status: 403 });
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;
	const body = await request.json().catch(() => null);
	let result;
	let parsedRows: InterpretedExpenseRow[] | undefined;
	if (undo) {
		const id = z.object({ requestId: z.uuid() }).safeParse(body);
		if (!id.success) return auth.json({ error: "Invalid batch." }, 400);
		result = await auth.supabase.rpc("undo_expense_batch", { p_request: id.data.requestId });
	} else {
		const parsed = input.safeParse(body);
		if (!parsed.success)
			return auth.json({ error: "Enter an expense of up to 500 characters." }, 400);
		const { text, requestId, source } = parsed.data;
		const hash = await crypto.subtle.digest(
			"SHA-256",
			new TextEncoder().encode(JSON.stringify([source, text])),
		);
		const args = {
			p_request: requestId,
			p_source: source,
			p_hash: Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join(""),
		};
		if (parsed.data.retry) {
			const receipt = await auth.supabase.rpc("record_expense_batch", { ...args, p_rows: null });
			if (receipt.error) {
				const mapped = sanitizeSupabaseError(receipt.error, "Unable to check the previous save.");
				return auth.json({ error: mapped.message }, mapped.status);
			}
			if (receipt.data) return auth.json({ result: receipt.data });
		}
		const quickLimit = await enforceDistributedRateLimit(auth.user.id, "ai_parse");
		if (!quickLimit.allowed) {
			return auth.json({ error: quickLimit.reason ?? "Try again in a minute." }, 429, {
				"Retry-After": String(quickLimit.retryAfterSeconds),
			});
		}

		const timeZone = await resolveUserTimeZone(auth.supabase, auth.user);
		const today = getTodayDateInTimeZone(timeZone);
		const geminiConfig = getGeminiServerConfig();
		const userRules = await getUserCategoryRules(auth.user.id);

		try {
			parsedRows = await interpretExpenses(
				text,
				today,
				geminiConfig,
				source === "ai_voice",
				userRules,
			);
		} catch (e) {
			if (e instanceof GeminiRequestError) {
				// Graceful deterministic fallback if Gemini is temporarily unavailable or unconfigured.
				try {
					parsedRows = await interpretExpenses(
						text,
						today,
						{ ...geminiConfig, configured: false, apiKey: "" },
						false,
						userRules,
					);
				} catch {
					return auth.json({ error: e.message }, e.status);
				}
			} else {
				return auth.json({ error: e instanceof Error ? e.message : "Check the expense." }, 422);
			}
		}

		result = await auth.supabase.rpc("record_expense_batch", {
			...args,
			p_rows: parsedRows,
		});
	}
	if (result.error) {
		const error = sanitizeSupabaseError(
			result.error,
			"Unable to change the expense batch. Check the database upgrade and retry.",
		);
		return auth.json({ error: error.message }, error.status);
	}
	return auth.json({ result: result.data, items: parsedRows });
}
export const POST = (request: Request) => handle(request, false);
export const DELETE = (request: Request) => handle(request, true);
