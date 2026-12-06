import { env as workerEnv } from "cloudflare:workers";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const FALLBACK_GEMINI_MODELS = [
	"gemini-3.5-flash-lite",
	"gemini-2.5-flash-lite",
	"gemini-3.1-flash-lite",
	"gemini-2.5-flash",
	"gemini-3-flash-preview",
] as const;

export type GeminiServerConfig = {
	configured: boolean;
	apiKey: string;
	model: string;
};

function readRuntimeSecret(name: string): string {
	try {
		const cfRecord = workerEnv as unknown as Record<string, unknown> | undefined;
		if (cfRecord && typeof cfRecord[name] === "string") {
			const val = cfRecord[name].trim();
			if (val) return val;
		}
	} catch {
		// Outside workerd runtime (e.g. unit tests) fall through to process.env.
	}

	if (typeof process !== "undefined" && process.env && typeof process.env[name] === "string") {
		const value = process.env[name].trim();
		if (value) return value;
	}
	return "";
}

export function normalizeGeminiModel(raw: string): string {
	const trimmed = raw.trim();
	if (!trimmed) return DEFAULT_GEMINI_MODEL;
	const withoutPrefix = trimmed.startsWith("models/") ? trimmed.slice("models/".length) : trimmed;
	if (!/^gemini-[a-zA-Z0-9._-]+$/.test(withoutPrefix)) {
		return DEFAULT_GEMINI_MODEL;
	}
	return withoutPrefix;
}

/**
 * Server-only Gemini Developer API configuration.
 * Never import this file from client components.
 */
export function getGeminiServerConfig(): GeminiServerConfig {
	const apiKey = readRuntimeSecret("GEMINI_API_KEY");
	const model = normalizeGeminiModel(readRuntimeSecret("GEMINI_MODEL"));

	return {
		configured: Boolean(apiKey),
		apiKey,
		model,
	};
}
