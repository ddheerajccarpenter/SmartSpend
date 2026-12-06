import { z } from "zod";
import { CATEGORY_NAMES } from "@/lib/finance/categories";
import { isValidIsoDate } from "@/lib/finance/dates";
import { isoDateSchema } from "@/lib/finance/schemas";
import {
	getUserCategoryRules,
	getUserRecurringRules,
	getUserSavingsGoals,
	getUserWallets,
	saveUserCategoryRules,
	saveUserRecurringRules,
	saveUserSavingsGoals,
	saveUserWallets,
	type CategoryRule,
	type RecurringRule,
	type SavingsGoal,
	type WalletAccount,
} from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";

function advanceDate(isoDate: string, freq: RecurringRule["frequency"]): string {
	const [y, m, d] = isoDate.split("-").map((n) => Number.parseInt(n, 10));
	const dt = new Date(Date.UTC(y, m - 1, d));
	if (freq === "daily") dt.setUTCDate(dt.getUTCDate() + 1);
	else if (freq === "weekly") dt.setUTCDate(dt.getUTCDate() + 7);
	else if (freq === "monthly") dt.setUTCMonth(dt.getUTCMonth() + 1);
	else if (freq === "yearly") dt.setUTCFullYear(dt.getUTCFullYear() + 1);
	return dt.toISOString().slice(0, 10);
}

const planningPostSchema = z.discriminatedUnion("kind", [
	z.object({
		kind: z.literal("recurring"),
		name: z.string().trim().min(1).max(120),
		amountMinor: z.number().int().min(1).max(100_000_000_000),
		category: z.enum(CATEGORY_NAMES),
		frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
		startDate: isoDateSchema,
		endDate: isoDateSchema.nullable().optional(),
		isSubscription: z.boolean().default(true),
		autoRecord: z.boolean().default(false),
		reminderEnabled: z.boolean().default(true),
	}),
	z.object({
		kind: z.literal("record_recurring"),
		id: z.string().uuid(),
	}),
	z.object({
		kind: z.literal("goal"),
		name: z.string().trim().min(1).max(100),
		targetMinor: z.number().int().min(1).max(100_000_000_000),
		targetDate: isoDateSchema.nullable().optional(),
		monthlyContributionMinor: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
	}),
	z.object({
		kind: z.literal("contribute_goal"),
		id: z.string().uuid(),
		amountMinor: z.number().int().min(1).max(100_000_000_000),
	}),
	z.object({
		kind: z.literal("rule"),
		keyword: z.string().trim().min(2).max(60),
		category: z.enum(CATEGORY_NAMES),
	}),
	z.object({
		kind: z.literal("wallet"),
		name: z.string().trim().min(1).max(60),
		kindType: z.enum(["cash", "upi", "bank", "card"]),
		balanceMinor: z.number().int().min(-100_000_000_000).max(100_000_000_000),
	}),
	z.object({
		kind: z.literal("transfer"),
		fromAccountId: z.string().uuid(),
		toAccountId: z.string().uuid(),
		amountMinor: z.number().int().min(1).max(100_000_000_000),
		note: z.string().trim().max(120).optional(),
		transferDate: isoDateSchema,
	}),
]);

const planningPatchSchema = z.object({
	kind: z.literal("recurring"),
	id: z.string().uuid(),
	status: z.enum(["active", "paused", "canceled"]).optional(),
	autoRecord: z.boolean().optional(),
});

const planningDeleteSchema = z.object({
	kind: z.enum(["recurring", "goal", "rule", "wallet"]),
	id: z.string().uuid(),
});

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request, { op: "planning.get" });
	if (auth instanceof Response) return auth;

	const [recurring, goals, categoryRules, wallets] = await Promise.all([
		getUserRecurringRules(auth.user.id),
		getUserSavingsGoals(auth.user.id),
		getUserCategoryRules(auth.user.id),
		getUserWallets(auth.user.id),
	]);

	return auth.json({ recurring, goals, categoryRules, wallets });
}

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "planning.post",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = planningPostSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid planning input." }, 400);
	}

	const data = parsed.data;
	const nowIso = new Date().toISOString();

	if (data.kind === "recurring") {
		if (data.endDate && data.endDate < data.startDate) {
			return auth.json({ error: "End date cannot be earlier than start date." }, 400);
		}
		const rules = await getUserRecurringRules(auth.user.id);
		const created: RecurringRule = {
			id: crypto.randomUUID(),
			name: data.name,
			amountMinor: data.amountMinor,
			category: data.category,
			frequency: data.frequency,
			startDate: data.startDate,
			endDate: data.endDate ?? null,
			nextDueDate: data.startDate,
			status: "active",
			isSubscription: data.isSubscription,
			autoRecord: data.autoRecord,
			reminderEnabled: data.reminderEnabled,
			lastRecordedDate: null,
			createdAt: nowIso,
		};
		const next = await saveUserRecurringRules(auth.user.id, [created, ...rules]);
		return auth.json({ recurring: next, created }, 201);
	}

	if (data.kind === "record_recurring") {
		const rules = await getUserRecurringRules(auth.user.id);
		const target = rules.find((r) => r.id === data.id);
		if (!target) {
			return auth.json({ error: "Recurring schedule not found." }, 404);
		}
		if (target.status !== "active") {
			return auth.json({ error: "Resume this schedule before recording an occurrence." }, 409);
		}
		if (target.lastRecordedDate === target.nextDueDate) {
			return auth.json({ error: "This occurrence was already recorded." }, 409);
		}

		// Deterministic request UUID from rule id + due date prevents double-recording on retries.
		const hashBuf = await crypto.subtle.digest(
			"SHA-256",
			new TextEncoder().encode(`rec:${auth.user.id}:${target.id}:${target.nextDueDate}`),
		);
		const bytes = new Uint8Array(hashBuf).slice(0, 16);
		bytes[6] = (bytes[6] & 0x0f) | 0x40;
		bytes[8] = (bytes[8] & 0x3f) | 0x80;
		const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
		const clientRequestId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;

		const { data: existing } = await auth.supabase
			.from("expenses")
			.select("*")
			.eq("user_id", auth.user.id)
			.eq("client_request_id", clientRequestId)
			.maybeSingle();

		let expense = existing;
		if (!expense) {
			const insertRes = await auth.supabase
				.from("expenses")
				.insert({
					user_id: auth.user.id,
					amount_minor: target.amountMinor,
					description: target.name,
					category: target.category,
					expense_date: isValidIsoDate(target.nextDueDate)
						? target.nextDueDate
						: new Date().toISOString().slice(0, 10),
					source: "manual",
					client_request_id: clientRequestId,
				})
				.select("*")
				.single();
			if (insertRes.error) {
				const mapped = sanitizeSupabaseError(
					insertRes.error,
					"Unable to record recurring expense.",
				);
				return auth.json({ error: mapped.message }, mapped.status);
			}
			expense = insertRes.data;
		}

		const nextDate = advanceDate(target.nextDueDate, target.frequency);
		const expired = Boolean(target.endDate && nextDate > target.endDate);
		const updatedRules = rules.map((r) =>
			r.id === target.id
				? {
						...r,
						lastRecordedDate: target.nextDueDate,
						nextDueDate: expired ? target.nextDueDate : nextDate,
						status: expired ? ("canceled" as const) : r.status,
					}
				: r,
		);
		await saveUserRecurringRules(auth.user.id, updatedRules);
		return auth.json({ recurring: updatedRules, expense }, 201);
	}

	if (data.kind === "goal") {
		const goals = await getUserSavingsGoals(auth.user.id);
		const created: SavingsGoal = {
			id: crypto.randomUUID(),
			name: data.name,
			targetMinor: data.targetMinor,
			contributedMinor: 0,
			targetDate: data.targetDate ?? null,
			monthlyContributionMinor: data.monthlyContributionMinor ?? null,
			createdAt: nowIso,
		};
		const next = await saveUserSavingsGoals(auth.user.id, [created, ...goals]);
		return auth.json({ goals: next, created }, 201);
	}

	if (data.kind === "contribute_goal") {
		const goals = await getUserSavingsGoals(auth.user.id);
		const found = goals.find((g) => g.id === data.id);
		if (!found) return auth.json({ error: "Savings goal not found." }, 404);
		const updated = goals.map((g) =>
			g.id === data.id
				? {
						...g,
						contributedMinor: Math.min(100_000_000_000, g.contributedMinor + data.amountMinor),
					}
				: g,
		);
		await saveUserSavingsGoals(auth.user.id, updated);
		return auth.json({ goals: updated });
	}

	if (data.kind === "rule") {
		const rules = await getUserCategoryRules(auth.user.id);
		const normalizedKeyword = data.keyword.toLowerCase();
		const filtered = rules.filter((r) => r.keyword.toLowerCase() !== normalizedKeyword);
		const created: CategoryRule = {
			id: crypto.randomUUID(),
			keyword: data.keyword,
			category: data.category,
			createdAt: nowIso,
		};
		const next = await saveUserCategoryRules(auth.user.id, [created, ...filtered]);
		return auth.json({ categoryRules: next, created }, 201);
	}

	if (data.kind === "wallet") {
		const ledger = await getUserWallets(auth.user.id);
		const created: WalletAccount = {
			id: crypto.randomUUID(),
			name: data.name,
			kind: data.kindType,
			balanceMinor: data.balanceMinor,
			updatedAt: nowIso,
		};
		const next = await saveUserWallets(auth.user.id, {
			...ledger,
			accounts: [...ledger.accounts, created],
		});
		return auth.json({ wallets: next, created }, 201);
	}

	if (data.fromAccountId === data.toAccountId) {
		return auth.json({ error: "Choose two different wallets for a transfer." }, 400);
	}
	const ledger = await getUserWallets(auth.user.id);
	const from = ledger.accounts.find((a) => a.id === data.fromAccountId);
	const to = ledger.accounts.find((a) => a.id === data.toAccountId);
	if (!from || !to) {
		return auth.json({ error: "Selected wallet was not found." }, 404);
	}
	const nextAccounts = ledger.accounts.map((a) => {
		if (a.id === from.id)
			return { ...a, balanceMinor: a.balanceMinor - data.amountMinor, updatedAt: nowIso };
		if (a.id === to.id)
			return { ...a, balanceMinor: a.balanceMinor + data.amountMinor, updatedAt: nowIso };
		return a;
	});
	const transfer = {
		id: crypto.randomUUID(),
		fromAccountId: from.id,
		toAccountId: to.id,
		amountMinor: data.amountMinor,
		note: data.note ?? "",
		transferDate: data.transferDate,
		createdAt: nowIso,
	};
	const nextWallets = await saveUserWallets(auth.user.id, {
		accounts: nextAccounts,
		transfers: [...ledger.transfers, transfer],
	});
	return auth.json({ wallets: nextWallets, transfer }, 201);
}

export async function PATCH(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "planning.patch",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = planningPatchSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid update." }, 400);
	}

	const rules = await getUserRecurringRules(auth.user.id);
	const found = rules.find((r) => r.id === parsed.data.id);
	if (!found) return auth.json({ error: "Schedule not found." }, 404);

	const updated = rules.map((r) =>
		r.id === parsed.data.id
			? {
					...r,
					status: parsed.data.status ?? r.status,
					autoRecord: parsed.data.autoRecord ?? r.autoRecord,
				}
			: r,
	);
	await saveUserRecurringRules(auth.user.id, updated);
	return auth.json({ recurring: updated });
}

export async function DELETE(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "expense_write",
		op: "planning.delete",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = planningDeleteSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: "Invalid delete target." }, 400);
	}

	const { kind, id } = parsed.data;
	if (kind === "recurring") {
		const next = (await getUserRecurringRules(auth.user.id)).filter((r) => r.id !== id);
		await saveUserRecurringRules(auth.user.id, next);
		return auth.json({ recurring: next });
	}
	if (kind === "goal") {
		const next = (await getUserSavingsGoals(auth.user.id)).filter((g) => g.id !== id);
		await saveUserSavingsGoals(auth.user.id, next);
		return auth.json({ goals: next });
	}
	if (kind === "rule") {
		const next = (await getUserCategoryRules(auth.user.id)).filter((r) => r.id !== id);
		await saveUserCategoryRules(auth.user.id, next);
		return auth.json({ categoryRules: next });
	}

	const ledger = await getUserWallets(auth.user.id);
	const next = await saveUserWallets(auth.user.id, {
		accounts: ledger.accounts.filter((a) => a.id !== id),
		transfers: ledger.transfers.filter((t) => t.fromAccountId !== id && t.toAccountId !== id),
	});
	return auth.json({ wallets: next });
}
