import { env as workerEnv } from "cloudflare:workers";
import {
	categoryRuleSchema,
	recurringRuleSchema,
	savingsGoalSchema,
	walletAccountSchema,
	walletTransferSchema,
	type CategoryRule,
	type RecurringRule,
	type SavingsGoal,
	type WalletAccount,
	type WalletLedgerState,
	type WalletTransfer,
} from "@/lib/finance/planning-types";
export {
	categoryRuleSchema,
	recurringRuleSchema,
	savingsGoalSchema,
	walletAccountSchema,
	walletTransferSchema,
	type CategoryRule,
	type RecurringRule,
	type SavingsGoal,
	type WalletAccount,
	type WalletLedgerState,
	type WalletTransfer,
};
import {
	DEFAULT_USER_PREFERENCES,
	sanitizePreferencesWithDefaults,
	type UserPreferences,
} from "@/lib/finance/preferences";

type KvNamespaceLike = {
	get: (key: string, type?: "text" | "json") => Promise<unknown>;
	put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
	delete: (key: string) => Promise<void>;
	list: (options?: { prefix?: string }) => Promise<{ keys: Array<{ name: string }> }>;
};

function getKv(): KvNamespaceLike | null {
	try {
		const record = workerEnv as unknown as Record<string, unknown> | undefined;
		const kv = record?.SMARTSPEND_STATE as KvNamespaceLike | undefined;
		return kv && typeof kv.get === "function" && typeof kv.put === "function" ? kv : null;
	} catch {
		return null;
	}
}

// Local in-memory mirror ONLY used in Vitest/Node unit tests when Cloudflare KV binding is absent.
const localFallbackKv = new Map<string, string>();

async function readUserJson<T>(key: string): Promise<T | null> {
	const kv = getKv();
	if (kv) {
		const val = await kv.get(key, "json");
		return (val as T | null) ?? null;
	}
	const raw = localFallbackKv.get(key);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as T;
	} catch {
		return null;
	}
}

async function writeUserJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
	const encoded = JSON.stringify(value);
	const kv = getKv();
	if (kv) {
		await kv.put(key, encoded, ttlSeconds ? { expirationTtl: ttlSeconds } : undefined);
		return;
	}
	localFallbackKv.set(key, encoded);
}

async function deleteUserKey(key: string): Promise<void> {
	const kv = getKv();
	if (kv) {
		await kv.delete(key);
		return;
	}
	localFallbackKv.delete(key);
}

function userKey(userId: string, domain: string): string {
	return `u:${userId}:${domain}`;
}

export async function purgeAllUserState(userId: string): Promise<void> {
	const prefix = `u:${userId}:`;
	const kv = getKv();
	if (kv && typeof kv.list === "function") {
		const listed = await kv.list({ prefix });
		await Promise.all(listed.keys.map((k) => kv.delete(k.name)));
		return;
	}
	for (const key of Array.from(localFallbackKv.keys())) {
		if (key.startsWith(prefix)) localFallbackKv.delete(key);
	}
}

// ---------------------------------------------------------------------------
// 1. User Preferences (strictly keyed by verified userId)
// ---------------------------------------------------------------------------
export async function getUserPreferences(userId: string): Promise<UserPreferences> {
	const stored = await readUserJson<unknown>(userKey(userId, "prefs"));
	if (!stored) return { ...DEFAULT_USER_PREFERENCES };
	return sanitizePreferencesWithDefaults(stored);
}

export async function saveUserPreferences(
	userId: string,
	patch: Partial<UserPreferences>,
): Promise<UserPreferences> {
	const current = await getUserPreferences(userId);
	const merged = sanitizePreferencesWithDefaults({
		...current,
		...patch,
		categoryBudgetsMinor: patch.categoryBudgetsMinor ?? current.categoryBudgetsMinor,
	});
	await writeUserJson(userKey(userId, "prefs"), merged);
	return merged;
}

// ---------------------------------------------------------------------------
// 2. Weekly AI Insight Snapshots (1 generation / user / calendar week)
// ---------------------------------------------------------------------------
export type WeeklyInsightSnapshot = {
	weekKey: string;
	periodStart: string;
	periodEnd: string;
	promptVersion: string;
	status: "ready" | "generating" | "error";
	createdAt: string;
	dataCutoffAt: string;
	headline: string;
	observations: string[];
	errorMessage?: string;
};

export async function getWeeklyInsightSnapshot(
	userId: string,
	weekKey: string,
	promptVersion = "v2",
): Promise<WeeklyInsightSnapshot | null> {
	const snapshot = await readUserJson<WeeklyInsightSnapshot>(
		userKey(userId, `insight:${promptVersion}:${weekKey}`),
	);
	return snapshot ?? null;
}

export async function saveWeeklyInsightSnapshot(
	userId: string,
	snapshot: WeeklyInsightSnapshot,
): Promise<void> {
	await writeUserJson(
		userKey(userId, `insight:${snapshot.promptVersion}:${snapshot.weekKey}`),
		snapshot,
		60 * 60 * 24 * 60,
	);
}

// ---------------------------------------------------------------------------
// 3. AI Chat Conversation History (strictly isolated by userId)
// ---------------------------------------------------------------------------
export type StoredChatTurn = {
	id: string;
	role: "user" | "assistant";
	content: string;
	highlights?: string[];
	createdAt: string;
};

export async function getUserChatHistory(userId: string): Promise<StoredChatTurn[]> {
	const rows = await readUserJson<StoredChatTurn[]>(userKey(userId, "chat"));
	return Array.isArray(rows) ? rows.slice(-40) : [];
}

export async function appendUserChatTurns(
	userId: string,
	turns: StoredChatTurn[],
): Promise<StoredChatTurn[]> {
	const existing = await getUserChatHistory(userId);
	const next = [...existing, ...turns].slice(-40);
	await writeUserJson(userKey(userId, "chat"), next, 60 * 60 * 24 * 90);
	return next;
}

export async function clearUserChatHistory(userId: string): Promise<void> {
	await deleteUserKey(userKey(userId, "chat"));
}

// ---------------------------------------------------------------------------
// 4. Recurring Expenses & Subscription Tracker
// ---------------------------------------------------------------------------
export async function getUserRecurringRules(userId: string): Promise<RecurringRule[]> {
	const raw = await readUserJson<unknown[]>(userKey(userId, "recurring"));
	if (!Array.isArray(raw)) return [];
	return raw
		.map((item) => recurringRuleSchema.safeParse(item))
		.filter((res): res is { success: true; data: RecurringRule } => res.success)
		.map((res) => res.data);
}

export async function saveUserRecurringRules(
	userId: string,
	rules: RecurringRule[],
): Promise<RecurringRule[]> {
	const clean = rules.slice(0, 50);
	await writeUserJson(userKey(userId, "recurring"), clean);
	return clean;
}

// ---------------------------------------------------------------------------
// 5. Savings Goals
// ---------------------------------------------------------------------------
export async function getUserSavingsGoals(userId: string): Promise<SavingsGoal[]> {
	const raw = await readUserJson<unknown[]>(userKey(userId, "goals"));
	if (!Array.isArray(raw)) return [];
	return raw
		.map((item) => savingsGoalSchema.safeParse(item))
		.filter((res): res is { success: true; data: SavingsGoal } => res.success)
		.map((res) => res.data);
}

export async function saveUserSavingsGoals(
	userId: string,
	goals: SavingsGoal[],
): Promise<SavingsGoal[]> {
	const clean = goals.slice(0, 25);
	await writeUserJson(userKey(userId, "goals"), clean);
	return clean;
}

// ---------------------------------------------------------------------------
// 6. Deterministic Category Rules (run before calling Gemini!)
// ---------------------------------------------------------------------------
export async function getUserCategoryRules(userId: string): Promise<CategoryRule[]> {
	const raw = await readUserJson<unknown[]>(userKey(userId, "category_rules"));
	if (!Array.isArray(raw)) return [];
	return raw
		.map((item) => categoryRuleSchema.safeParse(item))
		.filter((res): res is { success: true; data: CategoryRule } => res.success)
		.map((res) => res.data);
}

export async function saveUserCategoryRules(
	userId: string,
	rules: CategoryRule[],
): Promise<CategoryRule[]> {
	const clean = rules.slice(0, 50);
	await writeUserJson(userKey(userId, "category_rules"), clean);
	return clean;
}

// ---------------------------------------------------------------------------
// 7. User-Defined Accounts / Wallets (Cash, UPI, Bank) + Internal Transfers
// ---------------------------------------------------------------------------
export async function getUserWallets(userId: string): Promise<WalletLedgerState> {
	const raw = await readUserJson<{ accounts?: unknown[]; transfers?: unknown[] }>(
		userKey(userId, "wallets"),
	);
	if (!raw) return { accounts: [], transfers: [] };
	const accounts = Array.isArray(raw.accounts)
		? raw.accounts
				.map((a) => walletAccountSchema.safeParse(a))
				.filter((r): r is { success: true; data: WalletAccount } => r.success)
				.map((r) => r.data)
		: [];
	const transfers = Array.isArray(raw.transfers)
		? raw.transfers
				.map((t) => walletTransferSchema.safeParse(t))
				.filter((r): r is { success: true; data: WalletTransfer } => r.success)
				.map((r) => r.data)
		: [];
	return { accounts, transfers: transfers.slice(-50) };
}

export async function saveUserWallets(
	userId: string,
	state: WalletLedgerState,
): Promise<WalletLedgerState> {
	const clean = {
		accounts: state.accounts.slice(0, 12),
		transfers: state.transfers.slice(-50),
	};
	await writeUserJson(userKey(userId, "wallets"), clean);
	return clean;
}

export function resetUserStateFallbackForTests(): void {
	localFallbackKv.clear();
}
