import { env as workerEnv } from "cloudflare:workers";

export type SupabasePublicEnv = {
	configured: boolean;
	url: string;
	publishableKey: string;
};

function readRuntimeEnvVar(name: string): string {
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

/**
 * Resolves public-safe Supabase configuration (URL + publishable key only).
 * Never reads or returns SUPABASE_SECRET_KEY / service-role credentials.
 */
export function getSupabasePublicEnv(): SupabasePublicEnv {
	const url = readRuntimeEnvVar("NEXT_PUBLIC_SUPABASE_URL") || readRuntimeEnvVar("SUPABASE_URL");
	const publishableKey =
		readRuntimeEnvVar("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY") ||
		readRuntimeEnvVar("SUPABASE_PUBLISHABLE_KEY");

	return {
		configured: Boolean(url && publishableKey),
		url,
		publishableKey,
	};
}
