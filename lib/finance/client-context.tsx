"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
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
	normalizePeriodMonth,
} from "@/lib/finance/dates";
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
	recentExpenses: ExpenseRow[];
	commitments: CommitmentRow[];
};

type FinanceContextValue = {
	periodMonth: string;
	setPeriodMonth: (month: string) => void;
	summary: FinancialSummaryPayload | null;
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
	signOut: () => Promise<void>;
};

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

	const loadSummary = useCallback(async (targetMonth: string) => {
		setLoading(true);
		setError(null);
		try {
			const data = await requestJson<FinancialSummaryPayload>(
				`/api/summary?month=${encodeURIComponent(targetMonth)}`,
				{ method: "GET", cache: "no-store" },
			);
			setSummary(data);
			setUnauthorized(false);
		} catch (err) {
			const status = (err as { status?: number }).status;
			if (status === 401) {
				setUnauthorized(true);
				setSummary(null);
			} else {
				setError(err instanceof Error ? err.message : "Unable to load SmartSpend data.");
			}
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void loadSummary(periodMonth);
	}, [loadSummary, periodMonth]);

	const refresh = useCallback(async () => {
		await loadSummary(periodMonth);
	}, [loadSummary, periodMonth]);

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
		},
		[loadSummary, periodMonth],
	);

	const deleteExpense = useCallback(
		async (id: string) => {
			await requestJson(`/api/expenses/${encodeURIComponent(id)}`, {
				method: "DELETE",
			});
			await loadSummary(periodMonth);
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
		},
		[loadSummary, periodMonth],
	);

	const deleteCommitment = useCallback(
		async (id: string) => {
			await requestJson(`/api/commitments/${encodeURIComponent(id)}`, {
				method: "DELETE",
			});
			await loadSummary(periodMonth);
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
		},
		[loadSummary, periodMonth],
	);

	const unpayCommitment = useCallback(
		async (id: string, deleteExpense: boolean) => {
			await requestJson(`/api/commitments/${encodeURIComponent(id)}/unpay`, {
				method: "POST",
				body: JSON.stringify({ deleteExpense }),
			});
			await loadSummary(periodMonth);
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
		},
		[loadSummary, periodMonth],
	);

	const signOut = useCallback(async () => {
		try {
			const browserClient = getBrowserSupabaseClient(supabaseEnv);
			if (browserClient) {
				await browserClient.auth.signOut();
			}
		} finally {
			resetBrowserSupabaseClientCache();
			await fetch("/api/auth/signout", { method: "POST" }).catch(() => undefined);
			setSummary(null);
			setError(null);
		}
	}, [supabaseEnv]);

	const value = useMemo<FinanceContextValue>(
		() => ({
			periodMonth,
			setPeriodMonth,
			summary,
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
			signOut,
		}),
		[
			periodMonth,
			setPeriodMonth,
			summary,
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
