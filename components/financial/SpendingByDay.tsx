"use client";

import {
	faChevronDown,
	faChevronLeft,
	faChevronRight,
	faChevronUp,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useMemo, useState } from "react";
import { IconButton } from "@/components/ui/Buttons";
import { calculateCategorySummaries } from "@/lib/finance/calculations";
import { getCategoryIcon } from "@/lib/finance/categories";
import { useFinance } from "@/lib/finance/client-context";
import { formatMonthLabel } from "@/lib/finance/dates";
import { formatPaise } from "@/lib/finance/money";
import type { ExpenseRow } from "@/lib/supabase/types";

type ExplorerGranularity = "daily" | "weekly" | "monthly";

function addDaysIso(isoDate: string, delta: number): string {
	const dt = new Date(`${isoDate}T12:00:00Z`);
	dt.setUTCDate(dt.getUTCDate() + delta);
	return dt.toISOString().slice(0, 10);
}

function shortWeekday(isoDate: string): string {
	const dt = new Date(`${isoDate}T12:00:00Z`);
	return new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(dt);
}

function shortDayNum(isoDate: string): string {
	return isoDate.slice(8, 10);
}

export function SpendingByDay() {
	const { summary } = useFinance();
	const [granularity, setGranularity] = useState<ExplorerGranularity>("monthly");
	const [expandedDay, setExpandedDay] = useState<string | null>(null);
	const [selectedDay, setSelectedDay] = useState<string>("");

	const currency = summary?.profile.currency ?? "INR";
	const todayDate = summary?.todayDate ?? "";
	const activeDailyDate = selectedDay || todayDate;
	const monthExpenses = summary?.monthExpenses ?? [];

	const groupedByDay = useMemo(() => {
		const map = new Map<string, { total: number; items: ExpenseRow[] }>();
		for (const row of monthExpenses) {
			const prev = map.get(row.expense_date);
			if (prev) {
				prev.total += row.amount_minor;
				prev.items.push(row);
			} else {
				map.set(row.expense_date, { total: row.amount_minor, items: [row] });
			}
		}
		return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
	}, [monthExpenses]);

	const maxMonthDay = useMemo(
		() => Math.max(1, ...groupedByDay.map(([, entry]) => entry.total)),
		[groupedByDay],
	);

	const peakMonthDay = useMemo(() => {
		if (!groupedByDay.length) return null;
		return groupedByDay.reduce((best, cur) => (cur[1].total > best[1].total ? cur : best));
	}, [groupedByDay]);

	const weeklyBars = useMemo(() => {
		if (!summary?.weekRange) return [];
		const start = summary.weekRange.start;
		const totals = new Map<string, number>();
		for (const row of monthExpenses) {
			totals.set(row.expense_date, (totals.get(row.expense_date) ?? 0) + row.amount_minor);
		}
		return Array.from({ length: 7 }, (_, i) => {
			const iso = addDaysIso(start, i);
			return {
				iso,
				label: shortWeekday(iso),
				dayNum: shortDayNum(iso),
				total: totals.get(iso) ?? 0,
			};
		});
	}, [monthExpenses, summary?.weekRange]);

	const maxWeekDay = useMemo(
		() => Math.max(1, ...weeklyBars.map((item) => item.total)),
		[weeklyBars],
	);

	const dailyItems = useMemo(
		() => monthExpenses.filter((row) => row.expense_date === activeDailyDate),
		[monthExpenses, activeDailyDate],
	);

	const dailyTotal = useMemo(
		() => dailyItems.reduce((sum, item) => sum + item.amount_minor, 0),
		[dailyItems],
	);

	const dailyCategories = useMemo(
		() =>
			calculateCategorySummaries(
				dailyItems.map((e) => ({ category: e.category, amountMinor: e.amount_minor })),
			),
		[dailyItems],
	);

	return (
		<section className="ss-surface w-full min-w-0 rounded-3xl p-4 sm:p-5">
			<div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] pb-3">
				<div className="min-w-0">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
						Expense explorer
					</h2>
					<p className="mt-0.5 text-xs text-[var(--text-muted)]">
						{granularity === "daily"
							? `Daily breakdown · ${activeDailyDate || "Today"}`
							: granularity === "weekly"
								? summary?.weekRange
									? `Weekly · ${summary.weekRange.start} to ${summary.weekRange.end}`
									: "Weekly breakdown"
								: summary?.periodMonth
									? `Day-to-day · ${formatMonthLabel(summary.periodMonth)}`
									: "Day-to-day breakdown"}
					</p>
				</div>
				<div
					role="tablist"
					aria-label="Expense view granularity"
					className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1"
				>
					{(
						[
							{ id: "daily", label: "Daily" },
							{ id: "weekly", label: "Weekly" },
							{ id: "monthly", label: "Monthly" },
						] as const
					).map((tab) => {
						const active = granularity === tab.id;
						return (
							<button
								key={tab.id}
								type="button"
								role="tab"
								aria-selected={active}
								onClick={() => setGranularity(tab.id)}
								className={`ss-pressable ss-focus font-primary min-h-8 rounded-full px-3 text-[11px] font-semibold transition-colors ${
									active
										? "ss-chip-pop bg-[var(--accent)] text-[var(--accent-fg)]"
										: "text-[var(--text-muted)] hover:text-[var(--text)]"
								}`}
							>
								{tab.label}
							</button>
						);
					})}
				</div>
			</div>

			{granularity === "monthly" ? (
				<div key="monthly" className="ss-row-enter mt-3">
					{groupedByDay.length === 0 ? (
						<p className="py-4 text-xs text-[var(--text-muted)]">No expenses this month.</p>
					) : (
						<>
							<div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
								<span>
									Active days: <strong className="text-[var(--text)]">{groupedByDay.length}</strong>
								</span>
								{peakMonthDay ? (
									<span className="tabular-nums">
										Peak: <strong className="text-[var(--text)]">{peakMonthDay[0]}</strong> (
										{formatPaise(peakMonthDay[1].total, currency)})
									</span>
								) : null}
							</div>
							<div className="flex flex-col gap-2">
								{groupedByDay.map(([day, entry], index) => {
									const isOpen = expandedDay === day;
									const pct = Math.max(4, Math.round((100 * entry.total) / maxMonthDay));
									return (
										<div
											key={day}
											style={{ "--stagger-index": Math.min(index, 8) } as React.CSSProperties}
											className="ss-stagger-item rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/40 px-3 py-2.5"
										>
											<button
												type="button"
												aria-expanded={isOpen}
												onClick={() => setExpandedDay(isOpen ? null : day)}
												className="ss-focus grid w-full min-w-0 grid-cols-[5.2rem_minmax(0,1fr)_auto] items-center gap-2 text-left text-xs"
											>
												<span className="tabular-nums font-medium text-[var(--text)]">
													{day === todayDate ? "Today" : day.slice(5)}{" "}
													<span className="text-[10px] text-[var(--text-muted)]">
														({entry.items.length})
													</span>
												</span>
												<div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
													<div
														className="ss-bar-grow h-full rounded-full bg-[var(--accent)]"
														style={{ width: `${pct}%` }}
													/>
												</div>
												<span className="tabular-nums inline-flex items-center gap-1.5 font-semibold text-[var(--text)]">
													<span>{formatPaise(entry.total, currency)}</span>
													<FontAwesomeIcon
														icon={isOpen ? faChevronUp : faChevronDown}
														className="text-[10px] text-[var(--text-muted)]"
													/>
												</span>
											</button>
											{isOpen ? (
												<div className="ss-row-enter mt-2.5 flex flex-col gap-1.5 border-t border-[var(--border)] pt-2">
													{entry.items.map((item) => (
														<div
															key={item.id}
															className="flex items-center justify-between gap-2 text-xs"
														>
															<span className="flex min-w-0 items-center gap-2 text-[var(--text)]">
																<FontAwesomeIcon
																	icon={getCategoryIcon(item.category)}
																	className="shrink-0 text-[11px] text-[var(--text-muted)]"
																/>
																<span className="truncate">
																	{item.description || item.category}
																</span>
															</span>
															<span className="tabular-nums shrink-0 font-medium text-[var(--text)]">
																{formatPaise(item.amount_minor, currency)}
															</span>
														</div>
													))}
												</div>
											) : null}
										</div>
									);
								})}
							</div>
						</>
					)}
				</div>
			) : null}

			{granularity === "weekly" ? (
				<div key="weekly" className="ss-row-enter mt-4">
					{weeklyBars.length === 0 ? (
						<p className="py-4 text-xs text-[var(--text-muted)]">No weekly data available.</p>
					) : (
						<>
							<div className="grid grid-cols-7 items-end gap-1.5 sm:gap-2.5">
								{weeklyBars.map((bar) => {
									const heightPct =
										bar.total > 0 ? Math.max(12, Math.round((bar.total / maxWeekDay) * 100)) : 4;
									const isToday = bar.iso === todayDate;
									return (
										<button
											key={bar.iso}
											type="button"
											onClick={() => {
												setSelectedDay(bar.iso);
												setGranularity("daily");
											}}
											className="ss-pressable ss-focus flex min-w-0 flex-col items-center gap-1.5 rounded-xl py-1"
											title={`${bar.iso}: ${formatPaise(bar.total, currency)}`}
										>
											<span className="tabular-nums truncate text-[10px] font-medium text-[var(--text-muted)]">
												{bar.total > 0 ? formatPaise(bar.total, currency) : "—"}
											</span>
											<div className="flex h-24 w-full items-end justify-center rounded-xl bg-[var(--surface-2)] p-1">
												<div
													className={`w-full rounded-lg transition-[height] duration-300 ease-[var(--ease-md3)] ${
														bar.total > 0 ? "bg-[var(--accent)]" : "bg-[var(--border)]"
													}`}
													style={{ height: `${heightPct}%` }}
												/>
											</div>
											<span
												className={`font-primary text-[10px] uppercase ${
													isToday
														? "font-bold text-[var(--text)] underline"
														: "text-[var(--text-muted)]"
												}`}
											>
												{bar.label}
											</span>
										</button>
									);
								})}
							</div>
							<p className="mt-3 text-[11px] text-[var(--text-muted)]">
								Tap any day bar to inspect that day&apos;s itemized expenses.
							</p>
						</>
					)}
				</div>
			) : null}

			{granularity === "daily" ? (
				<div key="daily" className="ss-row-enter mt-3">
					<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-1.5">
							{activeDailyDate ? (
								<IconButton
									icon={faChevronLeft}
									label="Earlier day"
									size="sm"
									onClick={() => setSelectedDay(addDaysIso(activeDailyDate, -1))}
								/>
							) : null}
							<input
								type="date"
								aria-label="Insights day"
								value={activeDailyDate}
								onChange={(e) => setSelectedDay(e.target.value)}
								className="ss-focus tabular-nums min-h-10 max-w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)]"
							/>
							{activeDailyDate ? (
								<IconButton
									icon={faChevronRight}
									label="Next day"
									size="sm"
									onClick={() => setSelectedDay(addDaysIso(activeDailyDate, 1))}
								/>
							) : null}
						</div>
						<p className="font-display tabular-nums text-base font-bold text-[var(--text)]">
							{formatPaise(dailyTotal, currency)}
						</p>
					</div>

					{dailyItems.length === 0 ? (
						<p className="py-4 text-xs text-[var(--text-muted)]">
							No expenses recorded on {activeDailyDate || "this date"}.
						</p>
					) : (
						<div className="flex flex-col gap-3">
							<div className="flex flex-col gap-2">
								{dailyCategories.items.map((cat) => (
									<div key={cat.category} className="flex flex-col gap-1">
										<div className="flex items-center justify-between text-xs">
											<span className="font-primary flex items-center gap-1.5 font-semibold text-[var(--text)]">
												<FontAwesomeIcon
													icon={getCategoryIcon(cat.category)}
													className="text-[11px]"
												/>
												<span>{cat.category}</span>
											</span>
											<span className="tabular-nums text-[var(--text-muted)]">
												{formatPaise(cat.amountMinor, currency)} ({cat.sharePercent}%)
											</span>
										</div>
										<div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
											<div
												className="ss-bar-grow h-full rounded-full bg-[var(--accent)]"
												style={{ width: `${Math.min(100, cat.sharePercent)}%` }}
											/>
										</div>
									</div>
								))}
							</div>
							<div className="flex flex-col gap-1.5 border-t border-[var(--border)] pt-2.5">
								{dailyItems.map((item) => (
									<div key={item.id} className="flex items-center justify-between gap-2 text-xs">
										<span className="truncate text-[var(--text)]">
											{item.description || item.category}
										</span>
										<span className="tabular-nums shrink-0 font-semibold text-[var(--text)]">
											{formatPaise(item.amount_minor, currency)}
										</span>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			) : null}
		</section>
	);
}
