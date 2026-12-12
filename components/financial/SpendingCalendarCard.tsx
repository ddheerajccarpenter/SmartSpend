"use client";

import { faCalendarDays } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useMemo, useState } from "react";
import { GlassCard } from "@/components/liquid-glass";
import { useFinance } from "@/lib/finance/client-context";
import { formatMonthLabel, getMonthDateRange } from "@/lib/finance/dates";
import { formatPaise } from "@/lib/finance/money";
import { estimateRecurringMonthlyMinor, type RecurringRule } from "@/lib/finance/planning-types";

export function SpendingCalendarCard() {
	const { summary, preferences } = useFinance();
	const periodMonth = summary?.periodMonth ?? "2026-12-01";
	const currency = summary?.profile.currency ?? "INR";
	const [selectedDay, setSelectedDay] = useState<string>(summary?.todayDate ?? "");
	const [recurring, setRecurring] = useState<RecurringRule[]>([]);

	useEffect(() => {
		let cancelled = false;
		void fetch("/api/planning", { method: "GET", cache: "no-store" })
			.then((r) => (r.ok ? r.json() : null))
			.then((raw) => {
				const data = raw as { recurring?: RecurringRule[] } | null;
				if (!cancelled && data?.recurring) setRecurring(data.recurring);
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, []);

	const { daysInMonth, year, month } = useMemo(() => getMonthDateRange(periodMonth), [periodMonth]);

	const dayMap = useMemo(() => {
		const map = new Map<string, number>();
		for (const row of summary?.monthExpenses ?? []) {
			map.set(row.expense_date, (map.get(row.expense_date) ?? 0) + Number(row.amount_minor));
		}
		return map;
	}, [summary?.monthExpenses]);

	const maxDay = useMemo(() => Math.max(1, ...Array.from(dayMap.values())), [dayMap]);

	const firstWeekdayOffset = useMemo(() => {
		const dt = new Date(Date.UTC(year, month - 1, 1));
		const sundayZero = dt.getUTCDay();
		return preferences.weekStart === "sunday" ? sundayZero : (sundayZero + 6) % 7;
	}, [year, month, preferences.weekStart]);

	const headers =
		preferences.weekStart === "sunday"
			? ["S", "M", "T", "W", "T", "F", "S"]
			: ["M", "T", "W", "T", "F", "S", "S"];

	const selectedItems = useMemo(
		() => (summary?.monthExpenses ?? []).filter((e) => e.expense_date === selectedDay),
		[summary?.monthExpenses, selectedDay],
	);

	const recurringMonthly = useMemo(() => estimateRecurringMonthlyMinor(recurring), [recurring]);

	return (
		<GlassCard className="w-full min-w-0 rounded-[28px] p-4 sm:p-5">
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
				<div className="flex items-center gap-2">
					<FontAwesomeIcon icon={faCalendarDays} className="text-xs text-[var(--text-muted)]" />
					<div>
						<h2 className="font-primary text-sm font-semibold text-[var(--text)]">
							Spending calendar &amp; cash-flow outlook
						</h2>
						<p className="text-xs text-[var(--text-muted)]">
							{formatMonthLabel(periodMonth)} · Tap any day to inspect transactions
						</p>
					</div>
				</div>
			</div>

			<div className="mt-3 grid grid-cols-7 gap-1 text-center">
				{headers.map((h, i) => (
					<span
						key={`${h}-${i}`}
						className="font-primary pb-1 text-[11px] font-semibold text-[var(--text-muted)]"
					>
						{h}
					</span>
				))}
				{Array.from({ length: firstWeekdayOffset }).map((_, i) => (
					<span key={`blank-${i}`} aria-hidden="true" />
				))}
				{Array.from({ length: daysInMonth }, (_, i) => {
					const dayNum = i + 1;
					const iso = `${periodMonth.slice(0, 7)}-${String(dayNum).padStart(2, "0")}`;
					const total = dayMap.get(iso) ?? 0;
					const selected = selectedDay === iso;
					const intensity = total > 0 ? Math.max(0.18, Math.min(1, total / maxDay)) : 0;
					return (
						<button
							key={iso}
							type="button"
							aria-pressed={selected}
							aria-label={`${iso}, ${formatPaise(total, currency)}`}
							onClick={() => setSelectedDay(iso)}
							className={`ss-glass-detail ss-pressable ss-focus flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border py-1.5 text-xs ${
								selected
									? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
									: "border-[var(--border)] bg-[var(--surface-2)]/70 text-[var(--text)] hover:bg-[var(--surface-2)]"
							}`}
						>
							<span className="tabular-nums font-semibold">{dayNum}</span>
							<span
								aria-hidden="true"
								className="mt-0.5 h-1 w-3 rounded-full"
								style={{
									backgroundColor: selected ? "var(--accent-fg)" : "var(--accent)",
									opacity: total > 0 ? intensity : 0.1,
								}}
							/>
						</button>
					);
				})}
			</div>

			{selectedDay ? (
				<div className="ss-surface-secondary mt-3 rounded-2xl p-3 text-xs">
					<div className="flex items-center justify-between">
						<span className="font-primary font-semibold text-[var(--text)]">{selectedDay}</span>
						<span className="tabular-nums font-semibold text-[var(--text)]">
							{formatPaise(dayMap.get(selectedDay) ?? 0, currency)}
						</span>
					</div>
					{selectedItems.length > 0 ? (
						<ul className="mt-2 flex flex-col gap-1">
							{selectedItems.map((item) => (
								<li
									key={item.id}
									className="flex justify-between text-[11px] text-[var(--text-muted)]"
								>
									<span className="truncate">{item.description || item.category}</span>
									<span className="tabular-nums shrink-0 text-[var(--text)]">
										{formatPaise(item.amount_minor, currency)}
									</span>
								</li>
							))}
						</ul>
					) : (
						<p className="mt-1 text-[11px] text-[var(--text-muted)]">
							No expenses recorded on this day.
						</p>
					)}
				</div>
			) : null}

			<div className="ss-surface-secondary mt-3 grid grid-cols-2 gap-2 rounded-2xl p-3 text-xs">
				<div>
					<p className="font-primary text-[10px] font-semibold uppercase text-[var(--text-muted)]">
						Confirmed unpaid bills
					</p>
					<p className="tabular-nums mt-0.5 font-semibold text-[var(--text)]">
						{formatPaise(summary?.unpaidCommitmentTotalMinor ?? 0, currency)}
					</p>
				</div>
				<div>
					<p className="font-primary text-[10px] font-semibold uppercase text-[var(--text-muted)]">
						Projected recurring / mo (est.)
					</p>
					<p className="tabular-nums mt-0.5 font-semibold text-[var(--text)]">
						{formatPaise(recurringMonthly, currency)}
					</p>
				</div>
			</div>
		</GlassCard>
	);
}
