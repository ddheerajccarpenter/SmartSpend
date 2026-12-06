import { env as workerEnv } from "cloudflare:workers";

export type RateLimitScope =
	| "expense_write"
	| "ai_chat"
	| "ai_parse"
	| "voice"
	| "insight_refresh"
	| "export"
	| "account_sensitive";

export type RateLimitDecision = {
	allowed: boolean;
	retryAfterSeconds: number;
	limit: number;
	remaining: number;
	reason?: string;
};

type ScopePolicy = {
	bindingName?: "RL_EXPENSE_WRITE" | "RL_AI_CHAT" | "RL_VOICE" | "RL_EXPORT";
	windowSeconds: number;
	maxPerWindow: number;
	dailyMax?: number;
	message: string;
};

const POLICIES: Record<RateLimitScope, ScopePolicy> = {
	expense_write: {
		bindingName: "RL_EXPENSE_WRITE",
		windowSeconds: 60,
		maxPerWindow: 30,
		message: "Too many expense updates. Please wait a moment before trying again.",
	},
	ai_chat: {
		bindingName: "RL_AI_CHAT",
		windowSeconds: 60,
		maxPerWindow: 10,
		dailyMax: 50,
		message: "AI chat rate limit reached. Please wait before sending another question.",
	},
	ai_parse: {
		bindingName: "RL_AI_CHAT",
		windowSeconds: 60,
		maxPerWindow: 20,
		dailyMax: 150,
		message: "Too many AI expense parses. Please wait a moment or add manually.",
	},
	voice: {
		bindingName: "RL_VOICE",
		windowSeconds: 60,
		maxPerWindow: 10,
		dailyMax: 80,
		message: "Too many voice submissions. Please wait a minute or type your expense.",
	},
	insight_refresh: {
		windowSeconds: 3600,
		maxPerWindow: 3,
		dailyMax: 5,
		message: "Manual insight refresh limit reached. Your weekly snapshot remains available.",
	},
	export: {
		bindingName: "RL_EXPORT",
		windowSeconds: 3600,
		maxPerWindow: 3,
		message: "Export limit reached (3 per hour). Please wait before downloading again.",
	},
	account_sensitive: {
		windowSeconds: 300,
		maxPerWindow: 5,
		message: "Too many sensitive account attempts. Please wait a few minutes.",
	},
};

type KvNamespaceLike = {
	get: (key: string, type?: "text" | "json") => Promise<unknown>;
	put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
};

type RateLimitBindingLike = {
	limit: (options: { key: string }) => Promise<{ success: boolean }>;
};

function getKvBinding(): KvNamespaceLike | null {
	try {
		const record = workerEnv as unknown as Record<string, unknown> | undefined;
		const kv = record?.SMARTSPEND_STATE as KvNamespaceLike | undefined;
		return kv && typeof kv.get === "function" && typeof kv.put === "function" ? kv : null;
	} catch {
		return null;
	}
}

function getEdgeRateLimiter(name?: ScopePolicy["bindingName"]): RateLimitBindingLike | null {
	if (!name) return null;
	try {
		const record = workerEnv as unknown as Record<string, unknown> | undefined;
		const limiter = record?.[name] as RateLimitBindingLike | undefined;
		return limiter && typeof limiter.limit === "function" ? limiter : null;
	} catch {
		return null;
	}
}

type FallbackBucket = { timestamps: number[] };
const localWindowBuckets = new Map<string, FallbackBucket>();
const localDailyCounters = new Map<string, number>();

function checkLocalWindow(
	key: string,
	max: number,
	windowMs: number,
	now: number,
): {
	allowed: boolean;
	retryAfterSeconds: number;
	remaining: number;
} {
	const cutoff = now - windowMs;
	const existing = localWindowBuckets.get(key)?.timestamps.filter((t) => t > cutoff) ?? [];
	if (existing.length >= max) {
		const oldest = existing[0] ?? now;
		localWindowBuckets.set(key, { timestamps: existing });
		return {
			allowed: false,
			retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
			remaining: 0,
		};
	}
	existing.push(now);
	localWindowBuckets.set(key, { timestamps: existing });
	return {
		allowed: true,
		retryAfterSeconds: 0,
		remaining: Math.max(0, max - existing.length),
	};
}

/**
 * Enforces distributed Cloudflare RateLimit + KV-backed per-user sliding/fixed window
 * and daily quota limits across Worker isolates.
 */
export async function enforceDistributedRateLimit(
	userId: string,
	scope: RateLimitScope,
	now = Date.now(),
): Promise<RateLimitDecision> {
	const policy = POLICIES[scope];
	const kv = getKvBinding();
	const edgeLimiter = getEdgeRateLimiter(policy.bindingName);

	if (edgeLimiter) {
		try {
			const edgeRes = await edgeLimiter.limit({ key: `${scope}:${userId}` });
			if (!edgeRes.success) {
				return {
					allowed: false,
					retryAfterSeconds: 60,
					limit: policy.maxPerWindow,
					remaining: 0,
					reason: policy.message,
				};
			}
		} catch {
			// Fall through to KV / local check when local dev doesn't emulate RL binding.
		}
	}

	if (!kv) {
		const res = checkLocalWindow(
			`w:${scope}:${userId}`,
			policy.maxPerWindow,
			policy.windowSeconds * 1000,
			now,
		);
		if (!res.allowed) {
			return {
				allowed: false,
				retryAfterSeconds: res.retryAfterSeconds,
				limit: policy.maxPerWindow,
				remaining: 0,
				reason: policy.message,
			};
		}
		if (policy.dailyMax) {
			const dayKey = `d:${scope}:${userId}:${new Date(now).toISOString().slice(0, 10)}`;
			const count = localDailyCounters.get(dayKey) ?? 0;
			if (count >= policy.dailyMax) {
				const tomorrow = new Date(now);
				tomorrow.setUTCHours(24, 0, 0, 0);
				return {
					allowed: false,
					retryAfterSeconds: Math.max(60, Math.ceil((tomorrow.getTime() - now) / 1000)),
					limit: policy.dailyMax,
					remaining: 0,
					reason: `Daily limit (${policy.dailyMax}) reached. Try again tomorrow.`,
				};
			}
			localDailyCounters.set(dayKey, count + 1);
		}
		return {
			allowed: true,
			retryAfterSeconds: 0,
			limit: policy.maxPerWindow,
			remaining: res.remaining,
		};
	}

	const bucketIndex = Math.floor(now / (policy.windowSeconds * 1000));
	const windowKey = `rl:v1:${scope}:${userId}:${bucketIndex}`;
	const windowResetSec = Math.max(
		1,
		Math.ceil(((bucketIndex + 1) * policy.windowSeconds * 1000 - now) / 1000),
	);

	const rawWindow = await kv.get(windowKey, "json");
	const currentCount = typeof rawWindow === "number" && Number.isFinite(rawWindow) ? rawWindow : 0;
	if (currentCount >= policy.maxPerWindow) {
		return {
			allowed: false,
			retryAfterSeconds: windowResetSec,
			limit: policy.maxPerWindow,
			remaining: 0,
			reason: policy.message,
		};
	}

	let dailyKey: string | null = null;
	let dailyCount = 0;
	if (policy.dailyMax) {
		const dayIso = new Date(now).toISOString().slice(0, 10);
		dailyKey = `rl:day:v1:${scope}:${userId}:${dayIso}`;
		const rawDaily = await kv.get(dailyKey, "json");
		dailyCount = typeof rawDaily === "number" && Number.isFinite(rawDaily) ? rawDaily : 0;
		if (dailyCount >= policy.dailyMax) {
			const tomorrow = new Date(now);
			tomorrow.setUTCHours(24, 0, 0, 0);
			return {
				allowed: false,
				retryAfterSeconds: Math.max(60, Math.ceil((tomorrow.getTime() - now) / 1000)),
				limit: policy.dailyMax,
				remaining: 0,
				reason: `Daily quota (${policy.dailyMax}) reached. Resets at UTC midnight.`,
			};
		}
	}

	await kv.put(windowKey, JSON.stringify(currentCount + 1), {
		expirationTtl: Math.max(60, policy.windowSeconds + 15),
	});
	if (dailyKey) {
		await kv.put(dailyKey, JSON.stringify(dailyCount + 1), {
			expirationTtl: 90_000,
		});
	}

	return {
		allowed: true,
		retryAfterSeconds: 0,
		limit: policy.maxPerWindow,
		remaining: Math.max(0, policy.maxPerWindow - (currentCount + 1)),
	};
}

export function resetDistributedRateLimitForTests(): void {
	localWindowBuckets.clear();
	localDailyCounters.clear();
}
