"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";
import type { ExpenseCategory } from "@/lib/finance/categories";
import type {
	CategorySummaryItem,
	DailyAllowanceResult,
	SafeToSpendResult,
} from "@/lib/finance/calculations";
import {
	DEFAULT_TIMEZONE,
	getTodayDateInTimeZone,
	nextLocalDayStart,
	normalizePeriodMonth,
} from "@/lib/finance/dates";
import { DEFAULT_USER_PREFERENCES, type UserPreferences } from "@/lib/finance/preferences";
import { pushToast } from "@/components/ui/Toast";
import { getBrowserSupabaseClient, resetBrowserSupabaseClientCache } from "@/lib/supabase/client";
import { useSupabasePublicEnv } from "@/lib/supabase/config-context";
import type { CommitmentRow, ExpenseRow, MonthlyBudgetRow, ProfileRow } from "@/lib/supabase/types";

export type FinancialSummaryPayload = {
	profile: ProfileRow;
	email: string | null;
	todayDate: string;
	currentMonth: string;
	periodMonth: string;
	weekRange: { start: string; end: string };
	budget: MonthlyBudgetRow | null;
	safeToSpend: SafeToSpendResult;
	dailyAllowance: DailyAllowanceResult;
	monthlyExpenseTotalMinor: number;
	previousMonthExpenseTotalMinor: number;
	weeklyExpenseTotalMinor: number;
	unpaidCommitmentTotalMinor: number;
	paidCommitmentTotalMinor: number;
	categoryBreakdown: {
		totalMinor: number;
		items: CategorySummaryItem[];
	};
	monthExpenses: ExpenseRow[];
	recentExpenses: ExpenseRow[];
	commitments: CommitmentRow[];
	preferences?: UserPreferences;
};

type FinanceContextValue = {
	periodMonth: string;
	setPeriodMonth: (month: string) => void;
	summary: FinancialSummaryPayload | null;
	preferences: UserPreferences;
	loading: boolean;
	error: string | null;
	unauthorized: boolean;
	refresh: () => Promise<void>;
	createExpense: (input: {
		amountMinor: number;
		description: string;
		category: ExpenseCategory;
		expenseDate: string;
		clientRequestId: string;
	}) => Promise<void>;
	updateExpense: (
		id: string,
		input: {
			amountMinor?: number;
			description?: string;
			category?: ExpenseCategory;
			expenseDate?: string;
		},
	) => Promise<void>;
	deleteExpense: (id: string) => Promise<void>;
	saveBudget: (input: { periodMonth: string; amountMinor: number }) => Promise<void>;
	createCommitment: (input: {
		periodMonth: string;
		name: string;
		amountMinor: number;
		category: ExpenseCategory;
		dueDate: string;
	}) => Promise<void>;
	updateCommitment: (
		id: string,
		input: {
			name?: string;
			amountMinor?: number;
			category?: ExpenseCategory;
			dueDate?: string;
		},
	) => Promise<void>;
	deleteCommitment: (id: string) => Promise<void>;
	payCommitment: (
		id: string,
		input?: { expenseDate?: string; existingExpenseId?: string },
	) => Promise<void>;
	unpayCommitment: (id: string, deleteExpense: boolean) => Promise<void>;
	updateProfile: (input: { displayName: string; timezone: string }) => Promise<void>;
	updatePreferences: (
		patch: Partial<UserPreferences> & { displayName?: string; timezone?: string },
	) => Promise<void>;
	signOut: () => Promise<void>;
};

const changeSignal = "smartspend-finance-change";
export function notifyFinanceChanged() {
	// Other tabs re-fetch with their own session. Never put records or identifiers in storage.
	try {
		localStorage.setItem(changeSignal, crypto.randomUUID());
	} catch {
		/* Polling remains available. */
	}
}
const FinanceContext = createContext<FinanceContextValue | null>(null);

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
	const headers = new Headers(init?.headers);
	if (!headers.has("Content-Type")) {
		headers.set("Content-Type", "application/json");
	}
	const res = await fetch(url, {
		...init,
		headers,
	});
	const payload = (await res.json().catch(() => ({}))) as { error?: string } & T;
	if (!res.ok) {
		const err = new Error(payload.error || `Request failed (${res.status})`) as Error & {
			status?: number;
		};
		err.status = res.status;
		throw err;
	}
	if (init?.method && init.method !== "GET") notifyFinanceChanged();
	return payload;
}

export function FinanceProvider({ children }: Readonly<{ children: ReactNode }>) {
	const existing = useContext(FinanceContext);
	if (existing) {
		return <>{children}</>;
	}
	return <FinanceProviderRoot>{children}</FinanceProviderRoot>;
}

function FinanceProviderRoot({ children }: Readonly<{ children: ReactNode }>) {
	const supabaseEnv = useSupabasePublicEnv();
	const [periodMonth, setPeriodMonthState] = useState<string>(() =>
		normalizePeriodMonth(getTodayDateInTimeZone(DEFAULT_TIMEZONE))!,
	);
	const [summary, setSummary] = useState<FinancialSummaryPayload | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [unauthorized, setUnauthorized] = useState(false);

	const sequence = useRef(0);
	const loadSummary = useCallback(async (targetMonth: string) => {
		const serial = ++sequence.current;
		setLoading(true);
		setError(null);
		try {
			const data = await requestJson<FinancialSummaryPayload>(
				`/api/summary?month=${encodeURIComponent(targetMonth)}`,
				{ method: "GET", cache: "no-store" },
			);
			if (serial !== sequence.current) return;
			setSummary((previous) =>
				JSON.stringify(previous) === JSON.stringify(data) ? previous : data,
			);
			setUnauthorized(false);
		} catch (err) {
			if (serial !== sequence.current) return;
			const status = (err as { status?: number }).status;
			if (status === 401) {
				setUnauthorized(true);
				setSummary(null);
			} else {
				setError(err instanceof Error ? err.message : "Unable to load SmartSpend data.");
			}
		} finally {
			if (serial === sequence.current) setLoading(false);
		}
	}, []);

	useEffect(() => {
		void loadSummary(periodMonth);
	}, [loadSummary, periodMonth]);

	const refresh = useCallback(async () => {
		await loadSummary(periodMonth);
	}, [loadSummary, periodMonth]);

	useEffect(() => {
		const reload = () => {
			if (!document.hidden) void refresh();
		};
		const onStorage = (event: StorageEvent) => {
			if (event.key === changeSignal) reload();
		};
		window.addEventListener("storage", onStorage);
		const timer = setInterval(reload, 30000);
		window.addEventListener("focus", reload);
		window.addEventListener("online", reload);
		document.addEventListener("visibilitychange", reload);
		return () => {
			clearInterval(timer);
			window.removeEventListener("storage", onStorage);
			window.removeEventListener("focus", reload);
			window.removeEventListener("online", reload);
			document.removeEventListener("visibilitychange", reload);
		};
	}, [refresh]);
	useEffect(() => {
		const subscription = getBrowserSupabaseClient(supabaseEnv)?.auth.onAuthStateChange(
			(event, session) => {
				if (event === "SIGNED_OUT") {
					++sequence.current;
					setSummary(null);
					setError(null);
					setUnauthorized(true);
					return;
				}
				if (
					(event === "SIGNED_IN" || event === "USER_UPDATED") &&
					session?.user.id !== summary?.profile.id
				) {
					++sequence.current;
					setSummary(null);
					setError(null);
					setUnauthorized(false);
					void refresh();
					return;
				}
				if (event === "TOKEN_REFRESHED" && unauthorized) {
					setUnauthorized(false);
					void refresh();
				}
			},
		);
		return () => subscription?.data.subscription.unsubscribe();
	}, [supabaseEnv, refresh, summary?.profile.id, unauthorized]);

	useEffect(() => {
		if (!summary?.todayDate) return;
		const midnight = nextLocalDayStart(summary.profile.timezone);
		const timer = setTimeout(
			() => {
				void refresh();
			},
			Math.max(1, midnight - Date.now() + 50),
		);
		return () => clearTimeout(timer);
	}, [summary?.todayDate, summary?.profile.timezone, refresh]);
	const setPeriodMonth = useCallback((month: string) => {
		const normalized = normalizePeriodMonth(month);
		if (normalized) {
			setPeriodMonthState(normalized);
		}
	}, []);

	const createExpense = useCallback(
		async (input: {
			amountMinor: number;
			description: string;
			category: ExpenseCategory;
			expenseDate: string;
			clientRequestId: string;
		}) => {
			await requestJson("/api/expenses", {
				method: "POST",
				body: JSON.stringify(input),
			});
			await loadSummary(periodMonth);
			pushToast({
				title: "Expense added successfully",
				detail: input.description || undefined,
				tone: "success",
			});
		},
		[loadSummary, periodMonth],
	);

	const updateExpense = useCallback(
		async (
			id: string,
			input: {
				amountMinor?: number;
				description?: string;
				category?: ExpenseCategory;
				expenseDate?: string;
			},
		) => {
			await requestJson(`/api/expenses/${encodeURIComponent(id)}`, {
				method: "PATCH",
				body: JSON.stringify(input),
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Expense updated successfully", tone: "success" });
		},
		[loadSummary, periodMonth],
	);

	const deleteExpense = useCallback(
		async (id: string) => {
			await requestJson(`/api/expenses/${encodeURIComponent(id)}`, {
				method: "DELETE",
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Expense deleted", tone: "info" });
		},
		[loadSummary, periodMonth],
	);

	const saveBudget = useCallback(
		async (input: { periodMonth: string; amountMinor: number }) => {
			await requestJson("/api/budgets", {
				method: "PUT",
				body: JSON.stringify(input),
			});
			await loadSummary(input.periodMonth);
			pushToast({ title: "Monthly budget saved", tone: "success" });
		},
		[loadSummary],
	);

	const createCommitment = useCallback(
		async (input: {
			periodMonth: string;
			name: string;
			amountMinor: number;
			category: ExpenseCategory;
			dueDate: string;
		}) => {
			await requestJson("/api/commitments", {
				method: "POST",
				body: JSON.stringify(input),
			});
			await loadSummary(input.periodMonth);
			pushToast({
				title: "Commitment added",
				detail: input.name,
				tone: "success",
			});
		},
		[loadSummary],
	);

	const updateCommitment = useCallback(
		async (
			id: string,
			input: {
				name?: string;
				amountMinor?: number;
				category?: ExpenseCategory;
				dueDate?: string;
			},
		) => {
			await requestJson(`/api/commitments/${encodeURIComponent(id)}`, {
				method: "PATCH",
				body: JSON.stringify(input),
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Commitment updated", tone: "success" });
		},
		[loadSummary, periodMonth],
	);

	const deleteCommitment = useCallback(
		async (id: string) => {
			await requestJson(`/api/commitments/${encodeURIComponent(id)}`, {
				method: "DELETE",
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Commitment removed", tone: "info" });
		},
		[loadSummary, periodMonth],
	);

	const payCommitment = useCallback(
		async (id: string, input?: { expenseDate?: string; existingExpenseId?: string }) => {
			await requestJson(`/api/commitments/${encodeURIComponent(id)}/pay`, {
				method: "POST",
				body: JSON.stringify(input ?? {}),
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Commitment marked paid", tone: "success" });
		},
		[loadSummary, periodMonth],
	);

	const unpayCommitment = useCallback(
		async (id: string, deleteExpenseFlag: boolean) => {
			await requestJson(`/api/commitments/${encodeURIComponent(id)}/unpay`, {
				method: "POST",
				body: JSON.stringify({ deleteExpense: deleteExpenseFlag }),
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Commitment marked unpaid", tone: "info" });
		},
		[loadSummary, periodMonth],
	);

	const updateProfile = useCallback(
		async (input: { displayName: string; timezone: string }) => {
			await requestJson("/api/profile", {
				method: "PATCH",
				body: JSON.stringify(input),
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Profile saved", tone: "success" });
		},
		[loadSummary, periodMonth],
	);

	const updatePreferences = useCallback(
		async (patch: Partial<UserPreferences> & { displayName?: string; timezone?: string }) => {
			await requestJson("/api/preferences", {
				method: "PATCH",
				body: JSON.stringify(patch),
			});
			await loadSummary(periodMonth);
			pushToast({ title: "Preferences saved", tone: "success" });
		},
		[loadSummary, periodMonth],
	);

	const preferences = summary?.preferences ?? DEFAULT_USER_PREFERENCES;

	useEffect(() => {
		if (typeof document === "undefined") return;
		if (preferences.reducedMotionOverride === "reduce") {
			document.documentElement.dataset.motion = "reduce";
		} else {
			delete document.documentElement.dataset.motion;
		}
	}, [preferences.reducedMotionOverride]);

	const signOut = useCallback(async () => {
		++sequence.current;
		setSummary(null);
		setError(null);
		setUnauthorized(true);
		try {
			const browserClient = getBrowserSupabaseClient(supabaseEnv);
			if (browserClient) {
				await browserClient.auth.signOut();
			}
		} finally {
			resetBrowserSupabaseClientCache();
			await fetch("/api/auth/signout", { method: "POST" }).catch(() => undefined);
			notifyFinanceChanged();
			setSummary(null);
			setError(null);
		}
	}, [supabaseEnv]);

	const value = useMemo<FinanceContextValue>(
		() => ({
			periodMonth,
			setPeriodMonth,
			summary,
			preferences,
			loading,
			error,
			unauthorized,
			refresh,
			createExpense,
			updateExpense,
			deleteExpense,
			saveBudget,
			createCommitment,
			updateCommitment,
			deleteCommitment,
			payCommitment,
			unpayCommitment,
			updateProfile,
			updatePreferences,
			signOut,
		}),
		[
			periodMonth,
			setPeriodMonth,
			summary,
			preferences,
			loading,
			error,
			unauthorized,
			refresh,
			createExpense,
			updateExpense,
			deleteExpense,
			saveBudget,
			createCommitment,
			updateCommitment,
			deleteCommitment,
			payCommitment,
			unpayCommitment,
			updateProfile,
			updatePreferences,
			signOut,
		],
	);

	return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
	const ctx = useContext(FinanceContext);
	if (!ctx) {
		throw new Error("useFinance must be used within a FinanceProvider.");
	}
	return ctx;
}
