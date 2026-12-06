type BucketState = {
	timestamps: number[];
};

const userBuckets = new Map<string, BucketState>();

export type RateLimitResult = {
	allowed: boolean;
	retryAfterSeconds: number;
};

/**
 * Per-user sliding window limiter protecting AI endpoints from burst abuse.
 */
export function checkGeminiRateLimit(
	userId: string,
	maxRequests = 20,
	windowMs = 60_000,
	now = Date.now(),
): RateLimitResult {
	const cutoff = now - windowMs;
	const existing = userBuckets.get(userId);
	const recent = existing ? existing.timestamps.filter((ts) => ts > cutoff) : [];

	if (recent.length >= maxRequests) {
		const oldest = recent[0] ?? now;
		const retryAfterMs = Math.max(1000, oldest + windowMs - now);
		userBuckets.set(userId, { timestamps: recent });
		return {
			allowed: false,
			retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
		};
	}

	recent.push(now);
	userBuckets.set(userId, { timestamps: recent });
	return { allowed: true, retryAfterSeconds: 0 };
}

export function resetGeminiRateLimitForTests(): void {
	userBuckets.clear();
}
