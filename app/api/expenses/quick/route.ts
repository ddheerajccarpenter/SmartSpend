import { z } from "zod";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import { getTodayDateInTimeZone } from "@/lib/finance/dates";
import { interpretExpenses } from "@/lib/gemini/expense-batch";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { GeminiRequestError } from "@/lib/gemini/client";
import { checkGeminiRateLimit } from "@/lib/gemini/rate-limit";

const input = z.object({
	requestId: z.uuid(),
	retry: z.boolean().optional(),
	text: z.string().trim().min(1).max(500),
	source: z.enum(["ai_text", "ai_voice"]),
});
async function handle(request: Request, undo: boolean) {
	const origin = request.headers.get("origin");
	if (origin && origin !== new URL(request.url).origin)
		return Response.json({ error: "Invalid origin." }, { status: 403 });
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;
	const body = await request.json().catch(() => null);
	let result;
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
		if (!checkGeminiRateLimit(auth.user.id).allowed)
			return auth.json({ error: "Try again in a minute." }, 429);
		const profile = await auth.supabase
			.from("profiles")
			.select("timezone")
			.eq("id", auth.user.id)
			.single();
		if (profile.error) return auth.json({ error: "Could not load your timezone." }, 503);
		let rows;
		try {
			rows = await interpretExpenses(
				text,
				getTodayDateInTimeZone(profile.data.timezone),
				getGeminiServerConfig(),
 source==="ai_voice",
			);
		} catch (e) {
			return auth.json(
				{ error: e instanceof Error ? e.message : "Check the expense." },
				e instanceof GeminiRequestError ? e.status : 422,
			);
		}
		result = await auth.supabase.rpc("record_expense_batch", {
			...args,
			p_rows: rows,
		});
	}
	if (result.error) {
		const error = sanitizeSupabaseError(
			result.error,
			"Unable to change the expense batch. Check the database upgrade and retry.",
		);
		return auth.json({ error: error.message }, error.status);
	}
	return auth.json({ result: result.data });
}
export const POST = (request: Request) => handle(request, false);
export const DELETE = (request: Request) => handle(request, true);
