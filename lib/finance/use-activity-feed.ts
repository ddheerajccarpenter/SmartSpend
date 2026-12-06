"use client";

import { useCallback, useEffect, useState } from "react";
import { useIsViewportActive } from "@/components/DeviceViewportSwitch";
import { useFinance } from "@/lib/finance/client-context";
import type { ExpenseRow } from "@/lib/supabase/types";

export type ActivityPeriodFilter = "month" | "week" | "all";

export function useActivityFeed() {
	const viewportActive = useIsViewportActive();
	const { periodMonth, summary, deleteExpense } = useFinance();
	const [period, setPeriod] = useState<ActivityPeriodFilter>("month");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategory, setSelectedCategory] = useState("all");
	const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
	const [totalCount, setTotalCount] = useState(0);
	const [totalMinor, setTotalMinor] = useState(0);
	const [loading, setLoading] = useState(true);
	const [loadingMore, setLoadingMore] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [actionError, setActionError] = useState<string | null>(null);

	const fetchExpenses = useCallback(
		async (offset = 0, append = false) => {
			if (append) {
				setLoadingMore(true);
			} else {
				setLoading(true);
			}
			setError(null);
			try {
				const params = new URLSearchParams({
					period,
					month: periodMonth,
					category: selectedCategory,
					limit: "25",
					offset: String(offset),
				});
				if (searchQuery.trim()) {
					params.set("q", searchQuery.trim());
				}
				const res = await fetch(`/api/expenses?${params.toString()}`, {
					method: "GET",
					cache: "no-store",
				});
				const payload = (await res.json().catch(() => ({}))) as {
					error?: string;
					expenses?: ExpenseRow[];
					count?: number;
					totalMinor?: number;
				};
				if (!res.ok) {
					throw new Error(payload.error || "Unable to load expenses.");
				}
				const rows = payload.expenses ?? [];
				setExpenses((prev) => (append ? [...prev, ...rows] : rows));
				setTotalCount(payload.count ?? rows.length);
				setTotalMinor((prev) =>
					append
						? prev + rows.reduce((s, r) => s + Number(r.amount_minor), 0)
						: (payload.totalMinor ?? 0),
				);
			} catch (err) {
				setError(err instanceof Error ? err.message : "Unable to load expenses.");
			} finally {
				setLoading(false);
				setLoadingMore(false);
			}
		},
		[period, periodMonth, selectedCategory, searchQuery],
	);

	useEffect(() => {
		if (!viewportActive) return;
		const timer = setTimeout(() => {
			void fetchExpenses(0, false);
		}, 120);
		return () => clearTimeout(timer);
	}, [fetchExpenses, summary, viewportActive]);

	const handleDelete = useCallback(
		async (id: string) => {
			setActionError(null);
			try {
				await deleteExpense(id);
				await fetchExpenses(0, false);
			} catch (err) {
				setActionError(err instanceof Error ? err.message : "Unable to delete expense.");
			}
		},
		[deleteExpense, fetchExpenses],
	);

	return {
		period,
		setPeriod,
		searchQuery,
		setSearchQuery,
		selectedCategory,
		setSelectedCategory,
		expenses,
		totalCount,
		totalMinor,
		loading,
		loadingMore,
		error,
		actionError,
		clearActionError: () => setActionError(null),
		reload: () => void fetchExpenses(0, false),
		loadMore: () => void fetchExpenses(expenses.length, true),
		handleDelete,
	};
}
