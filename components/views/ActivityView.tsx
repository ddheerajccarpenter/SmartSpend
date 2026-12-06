"use client";

import { EXPENSE_CATEGORIES } from "@/lib/tokens";
import {
	faCalendar,
	faMagnifyingGlass,
	faPlus,
	faReceipt,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { PrimaryButton } from "@/components/ui/Buttons";
import { EmptyState, SectionHeader } from "@/components/ui/States";

const PERIOD_OPTIONS = ["This month", "This week", "All"] as const;

export function ActivityView() {
	const [period, setPeriod] = useState<(typeof PERIOD_OPTIONS)[number]>("This month");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategory, setSelectedCategory] = useState("all");

	return (
		<AppShell>
			{({ openQuickExpense }) => (
				<div className="flex flex-col gap-5">
					<div className="ss-divider-bottom pb-4">
						<SectionHeader
							title="Activity"
							subtitle="Search and filter recorded expenses."
							action={
								<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
									<FontAwesomeIcon icon={faPlus} className="text-xs" />
									<span>Add expense</span>
								</PrimaryButton>
							}
						/>

						{/* Filter controls */}
						<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
							<div className="flex flex-1 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]">
								<FontAwesomeIcon
									icon={faMagnifyingGlass}
									aria-hidden="true"
									className="text-xs text-[var(--text-muted)]"
								/>
								<label htmlFor="activity-search-input" className="sr-only">
									Search expenses
								</label>
								<input
									id="activity-search-input"
									type="search"
									value={searchQuery}
									onChange={(event) => setSearchQuery(event.target.value)}
									placeholder="Search expenses..."
									className="min-h-10 w-full bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
								/>
							</div>

							<div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5">
								<FontAwesomeIcon
									icon={faCalendar}
									aria-hidden="true"
									className="text-xs text-[var(--text-muted)]"
								/>
								<label htmlFor="activity-period-select" className="sr-only">
									Date period
								</label>
								<select
									id="activity-period-select"
									value={period}
									onChange={(event) =>
										setPeriod(event.target.value as (typeof PERIOD_OPTIONS)[number])
									}
									className="font-primary min-h-10 bg-transparent text-xs font-semibold text-[var(--text)] outline-none"
								>
									{PERIOD_OPTIONS.map((item) => (
										<option key={item} value={item}>
											{item}
										</option>
									))}
								</select>
							</div>
						</div>

						{/* Category pills */}
						<div role="group" aria-label="Filter by category" className="mt-3 flex flex-wrap gap-2">
							<button
								type="button"
								aria-pressed={selectedCategory === "all"}
								onClick={() => setSelectedCategory("all")}
								className={`ss-pressable ss-focus font-primary min-h-9 rounded-full border px-3.5 text-xs font-semibold ${
									selectedCategory === "all"
										? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
										: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
								}`}
							>
								All
							</button>
							{EXPENSE_CATEGORIES.map((category) => {
								const active = selectedCategory === category.id;
								return (
									<button
										key={category.id}
										type="button"
										aria-pressed={active}
										onClick={() => setSelectedCategory(category.id)}
										className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold ${
											active
												? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
												: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
										}`}
									>
										<FontAwesomeIcon icon={category.icon} className="text-[11px]" />
										<span>{category.label}</span>
									</button>
								);
							})}
						</div>
					</div>

					<EmptyState
						icon={faReceipt}
						title="No expenses yet."
						description={`No recorded transactions for "${period}". Expense history loads from Supabase in Phase 2.`}
						action={
							<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
								Add your first expense
							</PrimaryButton>
						}
					/>
				</div>
			)}
		</AppShell>
	);
}
