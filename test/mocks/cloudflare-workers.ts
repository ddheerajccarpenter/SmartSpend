type MockKvEntry = {
	value: string;
	expiresAt?: number;
};

const kvStore = new Map<string, MockKvEntry>();
const rlStore = new Map<string, number[]>();

export const mockKv = {
	async get(key: string, type?: string): Promise<unknown> {
		const entry = kvStore.get(key);
		if (!entry) return null;
		if (entry.expiresAt && Date.now() > entry.expiresAt) {
			kvStore.delete(key);
			return null;
		}
		if (type === "json") {
			try {
				return JSON.parse(entry.value) as unknown;
			} catch {
				return null;
			}
		}
		return entry.value;
	},
	async put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void> {
		const expiresAt =
			options?.expirationTtl && options.expirationTtl > 0
				? Date.now() + options.expirationTtl * 1000
				: undefined;
		kvStore.set(key, { value, expiresAt });
	},
	async delete(key: string): Promise<void> {
		kvStore.delete(key);
	},
	async list(options?: { prefix?: string }): Promise<{ keys: Array<{ name: string }> }> {
		const prefix = options?.prefix ?? "";
		const keys: Array<{ name: string }> = [];
		const now = Date.now();
		for (const [name, entry] of kvStore.entries()) {
			if (entry.expiresAt && now > entry.expiresAt) {
				kvStore.delete(name);
				continue;
			}
			if (name.startsWith(prefix)) keys.push({ name });
		}
		return { keys };
	},
};

function createMockLimiter(limit: number) {
	return {
		async limit({ key }: { key: string }): Promise<{ success: boolean }> {
			const now = Date.now();
			const recent = (rlStore.get(key) ?? []).filter((ts) => ts > now - 60_000);
			if (recent.length >= limit) {
				rlStore.set(key, recent);
				return { success: false };
			}
			recent.push(now);
			rlStore.set(key, recent);
			return { success: true };
		},
	};
}

export const env = {
	SMARTSPEND_STATE: mockKv,
	RL_EXPENSE_WRITE: createMockLimiter(30),
	RL_AI_CHAT: createMockLimiter(10),
	RL_VOICE: createMockLimiter(10),
	RL_EXPORT: createMockLimiter(5),
};

export function resetMockCloudflareEnv(): void {
	kvStore.clear();
	rlStore.clear();
}
