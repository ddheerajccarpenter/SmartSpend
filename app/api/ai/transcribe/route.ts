import { z } from "zod";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";
import { callGeminiStructuredJson, GeminiRequestError } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { checkGeminiRateLimit } from "@/lib/gemini/rate-limit";
export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;
	const origin = request.headers.get("origin");
	if (origin && origin !== new URL(request.url).origin)
		return auth.json({ error: "Invalid origin." }, 403);
	if (!checkGeminiRateLimit(auth.user.id).allowed)
		return auth.json({ error: "Try again in a minute." }, 429);
	if (request.headers.get("Content-Type") !== "audio/wav")
		return auth.json({ error: "Unsupported recording format." }, 415);
	const reader = request.body?.getReader();
	if (!reader) return auth.json({ error: "Empty recording." }, 400);
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.length;
		if (size > 1030000) {
			await reader.cancel();
			return auth.json({ error: "Recording too long." }, 413);
		}
		chunks.push(value);
	}
	const bytes = Buffer.concat(chunks);
	if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE")
		return auth.json({ error: "Invalid recording." }, 400);
	try {
		const result = await callGeminiStructuredJson({
			config: getGeminiServerConfig(),
			systemInstruction:
				"Transcribe this expense note exactly in English, Hindi or Hinglish. Write monetary amounts using digits. Return an empty transcript if unintelligible.",
			parts: [{ inlineData: { mimeType: "audio/wav", data: bytes.toString("base64") } }],
			responseJsonSchema: {
				type: "object",
				properties: { transcript: { type: "string" } },
				required: ["transcript"],
			},
			outputSchema: z.object({ transcript: z.string().trim().min(1).max(500) }),
		});
		return auth.json(result);
	} catch (e) {
		return auth.json(
			{ error: e instanceof Error ? e.message : "Transcription failed." },
			e instanceof GeminiRequestError ? e.status : 502,
		);
	}
}
