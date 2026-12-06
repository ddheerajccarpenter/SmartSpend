import { z } from "zod";
import { GeminiRequestError, callGeminiStructuredJson } from "@/lib/gemini/client";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { enforceDistributedRateLimit } from "@/lib/security/rate-limit";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

const ALLOWED_AUDIO_MIMES = new Set([
	"audio/wav",
	"audio/wave",
	"audio/x-wav",
	"audio/webm",
	"video/webm",
	"audio/mp4",
	"audio/m4a",
	"audio/x-m4a",
	"audio/ogg",
	"audio/mpeg",
	"audio/aac",
	"audio/flac",
]);

const MAX_WAV_BYTES = 1_200_000;
const MAX_COMPRESSED_BYTES = 3_600_000;

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request);
	if (auth instanceof Response) return auth;

	const origin = request.headers.get("origin");
	if (origin && origin !== new URL(request.url).origin) {
		return auth.json({ error: "Invalid origin." }, 403);
	}

	const voiceLimit = await enforceDistributedRateLimit(auth.user.id, "voice");
	if (!voiceLimit.allowed) {
		return auth.json(
			{
				error: voiceLimit.reason ?? "Too many voice requests. Try again in a minute.",
				retryAfterSeconds: voiceLimit.retryAfterSeconds,
			},
			429,
			{ "Retry-After": String(voiceLimit.retryAfterSeconds) },
		);
	}

	const rawContentType = request.headers.get("Content-Type") ?? "";
	const baseMime = rawContentType.split(";")[0]?.trim().toLowerCase() ?? "";
	if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
		return auth.json({ error: "Unsupported recording format." }, 415);
	}

	const isWav = baseMime === "audio/wav" || baseMime === "audio/wave" || baseMime === "audio/x-wav";
	const maxBytes = isWav ? MAX_WAV_BYTES : MAX_COMPRESSED_BYTES;

	const reader = request.body?.getReader();
	if (!reader) return auth.json({ error: "Empty recording." }, 400);

	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.length;
		if (size > maxBytes) {
			await reader.cancel();
			return auth.json({ error: "Recording too long. Keep clips under 30 seconds." }, 413);
		}
		chunks.push(value);
	}

	const bytes = Buffer.concat(chunks);
	if (bytes.byteLength < 64) {
		return auth.json({ error: "Empty recording. Speak clearly and try again." }, 400);
	}

	if (isWav) {
		if (bytes.toString("ascii", 0, 4) !== "RIFF" || bytes.toString("ascii", 8, 12) !== "WAVE") {
			return auth.json({ error: "Invalid audio recording." }, 400);
		}
	}

	const inlineMime = isWav
		? "audio/wav"
		: baseMime === "video/webm"
			? "audio/webm"
			: baseMime === "audio/x-m4a"
				? "audio/mp4"
				: baseMime;

	try {
		const result = await callGeminiStructuredJson({
			config: getGeminiServerConfig(),
			systemInstruction: [
				"Transcribe this spoken expense note faithfully in English, Hindi (Latin/Devanagari), or Hinglish.",
				"Write all spoken monetary amounts using digits (e.g. 'hundred rupees' or 'sau rupaye' -> '100 rupees', '84 rupees for bus and 45 for cab' -> '84 rupees for bus and 45 for cab').",
				"Preserve all items, amounts, and relative date words ('today', 'aaj', 'yesterday', 'kal').",
				"Return an empty string if the audio is silent or unintelligible.",
			].join(" "),
			parts: [{ inlineData: { mimeType: inlineMime, data: bytes.toString("base64") } }],
			responseJsonSchema: {
				type: "object",
				properties: { transcript: { type: "string" } },
				required: ["transcript"],
			},
			outputSchema: z.object({ transcript: z.string().trim().max(500) }),
		});

		if (!result.transcript) {
			return auth.json(
				{ error: "Could not hear an expense clearly. Please try again or type it." },
				422,
			);
		}

		return auth.json({ transcript: result.transcript });
	} catch (e) {
		return auth.json(
			{ error: e instanceof Error ? e.message : "Transcription failed." },
			e instanceof GeminiRequestError ? e.status : 502,
		);
	}
}
