"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useIsViewportActive } from "@/components/DeviceViewportSwitch";
import { useFinance } from "@/lib/finance/client-context";
import type { ExpenseRow } from "@/lib/supabase/types";

export type ActivityPeriodFilter = "today" | "week" | "month" | "all";
export type ActivitySortOrder = "newest" | "highest" | "lowest";

function escapeCsvCell(value: string): string {
	if (/[",\n\r]/.test(value)) {
		return `"${value.replaceAll('"', '""')}"`;
	}
	return value;
}

export function useActivityFeed() {
	const viewportActive = useIsViewportActive();
	const { periodMonth, summary, deleteExpense } = useFinance();
	const [period, setPeriod] = useState<ActivityPeriodFilter>("month");
	const [sortOrder, setSortOrder] = useState<ActivitySortOrder>("newest");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategory, setSelectedCategory] = useState("all");
	const [rawExpenses, setRawExpenses] = useState<ExpenseRow[]>([]);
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
				setRawExpenses((prev) => (append ? [...prev, ...rows] : rows));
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

	const expenses = useMemo(() => {
		if (sortOrder === "newest") return rawExpenses;
		const copy = [...rawExpenses];
		copy.sort((a, b) =>
			sortOrder === "highest" ? b.amount_minor - a.amount_minor : a.amount_minor - b.amount_minor,
		);
		return copy;
	}, [rawExpenses, sortOrder]);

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

	const hasActiveFilters =
		period !== "month" ||
		sortOrder !== "newest" ||
		selectedCategory !== "all" ||
		searchQuery.trim().length > 0;

	const clearFilters = useCallback(() => {
		setPeriod("month");
		setSortOrder("newest");
		setSelectedCategory("all");
		setSearchQuery("");
	}, []);

	const exportCsv = useCallback(() => {
		if (!expenses.length || typeof document === "undefined") return;
		const header = ["Date", "Description", "Category", "Amount (INR)", "Source"];
		const lines = [
			header.join(","),
			...expenses.map((row) =>
				[
					row.expense_date,
					escapeCsvCell(row.description || row.category),
					escapeCsvCell(row.category),
					(row.amount_minor / 100).toFixed(2),
					row.source,
				].join(","),
			),
		];
		const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `smartspend-${period}-${periodMonth.slice(0, 7)}.csv`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	}, [expenses, period, periodMonth]);

	return {
		period,
		setPeriod,
		sortOrder,
		setSortOrder,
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
		hasActiveFilters,
		clearFilters,
		exportCsv,
		clearActionError: () => setActionError(null),
		reload: () => void fetchExpenses(0, false),
		loadMore: () => void fetchExpenses(rawExpenses.length, true),
		handleDelete,
	};
}
