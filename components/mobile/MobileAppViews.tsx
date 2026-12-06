"use client";

import {
	EXPENSE_CATEGORIES,
	type ExpenseCategory,
	getCategoryIcon,
} from "@/lib/finance/categories";
import { useFinance } from "@/lib/finance/client-context";
import {
	DEFAULT_TIMEZONE,
	formatMonthLabel,
	getTodayDateInTimeZone,
	isValidIsoDate,
	shiftPeriodMonth,
} from "@/lib/finance/dates";
import { formatPaise, paiseToEditableString, parseRupeesToPaise } from "@/lib/finance/money";
import {
	type ActivityPeriodFilter,
	type ActivitySortOrder,
	useActivityFeed,
} from "@/lib/finance/use-activity-feed";
import { useInsightsAi } from "@/lib/gemini/use-expense-ai";
import type { CommitmentRow } from "@/lib/supabase/types";
import {
	faArrowDownWideShort,
	faCalendar,
	faChartSimple,
	faChevronLeft,
	faChevronRight,
	faDownload,
	faMagnifyingGlass,
	faPlus,
	faReceipt,
	faRightFromBracket,
	faShieldHalved,
	faSliders,
	faUser,
	faWallet,
	faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ExpenseHome } from "@/components/expense/ExpenseHome";
import { MonthlyRecapCard } from "@/components/financial/MonthlyRecapCard";
import { SpendingByDay } from "@/components/financial/SpendingByDay";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
	AssistantInput,
	AssistantMessage,
	InsightCard,
	SuggestionChip,
} from "@/components/ai/AssistantPresentation";
import {
	BudgetProgress,
	CategoryChartContainer,
	CommitmentRow as CommitmentRowCard,
	FinancialSummaryCard,
	SummaryMetric,
	TransactionRow,
} from "@/components/financial/FinancialDisplay";
import { MobileAppShell } from "@/components/mobile/MobileAppShell";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, CategorySelector, DateInput, TextField } from "@/components/ui/Inputs";
import {
	EmptyState,
	ErrorState,
	LoadingSkeleton,
	SectionHeader,
	StatusPill,
} from "@/components/ui/States";

function describeSafeToSpend(
	safeToSpendMinor: number | null,
	currency: string,
	monthlyExpenseMinor: number,
	unpaidCommitmentMinor: number,
): { value?: string; supportingText: string } {
	if (safeToSpendMinor === null) {
		return {
			supportingText: "No monthly budget set for this month yet.",
		};
	}
	if (safeToSpendMinor < 0) {
		return {
			value: formatPaise(safeToSpendMinor, currency),
			supportingText: `Over budget by ${formatPaise(Math.abs(safeToSpendMinor), currency)} (${formatPaise(monthlyExpenseMinor, currency)} spent, ${formatPaise(unpaidCommitmentMinor, currency)} unpaid commitments).`,
		};
	}
	return {
		value: formatPaise(safeToSpendMinor, currency),
		supportingText: `Spent ${formatPaise(monthlyExpenseMinor, currency)} · Reserved ${formatPaise(unpaidCommitmentMinor, currency)}`,
	};
}

export function MobileHomeView() {
	return (
		<MobileAppShell>
			{({ openQuickExpense }) => (
				<ExpenseHome
					onEdit={(row) => openQuickExpense("", row)}
					onClarify={(note, defaultDate) =>
						openQuickExpense({ description: note, expenseDate: defaultDate || undefined }, null)
					}
					onManual={(defaultDate) =>
						openQuickExpense({ expenseDate: defaultDate || undefined }, null)
					}
				/>
			)}
		</MobileAppShell>
	);
}

const PERIOD_LABELS: Array<{ value: ActivityPeriodFilter; label: string }> = [
	{ value: "today", label: "Today" },
	{ value: "week", label: "This week" },
	{ value: "month", label: "This month" },
	{ value: "all", label: "All" },
];

const SORT_LABELS: Array<{ value: ActivitySortOrder; label: string }> = [
	{ value: "newest", label: "Newest first" },
	{ value: "highest", label: "Highest amount" },
	{ value: "lowest", label: "Lowest amount" },
];

export function MobileActivityView() {
	return (
		<MobileAppShell>
			{({ openQuickExpense }) => <MobileActivityContent openQuickExpense={openQuickExpense} />}
		</MobileAppShell>
	);
}

function MobileActivityContent({
	openQuickExpense,
}: {
	openQuickExpense: (
		initialText?: string,
		editingExpense?: import("@/lib/supabase/types").ExpenseRow | null,
	) => void;
}) {
	const { summary } = useFinance();
	const feed = useActivityFeed();
	const searchId = useId();
	const periodId = useId();
	const sortId = useId();
	const currency = summary?.profile.currency ?? "INR";

	return (
		<div className="flex flex-col gap-4">
			<div className="border-b border-[var(--border)] pb-4">
				<SectionHeader
					title="Activity"
					subtitle={
						feed.expenses.length > 0
							? `${feed.totalCount} record(s) · ${formatPaise(feed.totalMinor, currency)}`
							: undefined
					}
					action={
						<div className="flex items-center gap-1.5">
							{feed.expenses.length > 0 ? (
								<SecondaryButton size="sm" onClick={feed.exportCsv}>
									<FontAwesomeIcon icon={faDownload} className="text-xs" />
									<span>CSV</span>
								</SecondaryButton>
							) : null}
							<PrimaryButton size="sm" onClick={() => openQuickExpense("", null)}>
								<FontAwesomeIcon icon={faPlus} className="text-xs" />
								<span>Add</span>
							</PrimaryButton>
						</div>
					}
				/>

				<div className="mt-3 flex flex-col gap-2.5">
					<div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5">
						<FontAwesomeIcon
							icon={faMagnifyingGlass}
							aria-hidden="true"
							className="text-xs text-[var(--text-muted)]"
						/>
						<label htmlFor={searchId} className="sr-only">
							Search expenses
						</label>
						<input
							id={searchId}
							type="search"
							value={feed.searchQuery}
							onChange={(event) => feed.setSearchQuery(event.target.value)}
							placeholder="Search expenses..."
							className="min-h-10 w-full bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
						/>
					</div>

					<div className="grid grid-cols-2 gap-2">
						<div className="flex min-w-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3">
							<FontAwesomeIcon
								icon={faCalendar}
								aria-hidden="true"
								className="shrink-0 text-xs text-[var(--text-muted)]"
							/>
							<label htmlFor={periodId} className="sr-only">
								Date period
							</label>
							<select
								id={periodId}
								value={feed.period}
								onChange={(event) => feed.setPeriod(event.target.value as ActivityPeriodFilter)}
								className="font-primary min-h-10 w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--text)] outline-none"
							>
								{PERIOD_LABELS.map((item) => (
									<option key={item.value} value={item.value}>
										{item.label}
									</option>
								))}
							</select>
						</div>
						<div className="flex min-w-0 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3">
							<FontAwesomeIcon
								icon={faArrowDownWideShort}
								aria-hidden="true"
								className="shrink-0 text-xs text-[var(--text-muted)]"
							/>
							<label htmlFor={sortId} className="sr-only">
								Sort expenses
							</label>
							<select
								id={sortId}
								value={feed.sortOrder}
								onChange={(event) => feed.setSortOrder(event.target.value as ActivitySortOrder)}
								className="font-primary min-h-10 w-full min-w-0 bg-transparent text-xs font-semibold text-[var(--text)] outline-none"
							>
								{SORT_LABELS.map((item) => (
									<option key={item.value} value={item.value}>
										{item.label}
									</option>
								))}
							</select>
						</div>
					</div>
				</div>

				<div className="mt-3 flex flex-wrap gap-1.5">
					{feed.hasActiveFilters ? (
						<button
							type="button"
							onClick={feed.clearFilters}
							className="ss-pressable ss-focus font-primary min-h-9 rounded-full border border-[var(--border-dashed)] bg-[var(--surface-2)] px-3 text-xs font-semibold text-[var(--text)]"
						>
							Reset filters
						</button>
					) : null}
					<button
						type="button"
						aria-pressed={feed.selectedCategory === "all"}
						onClick={() => feed.setSelectedCategory("all")}
						className={`ss-pressable ss-focus font-primary min-h-9 rounded-full border px-3 text-xs font-semibold ${
							feed.selectedCategory === "all"
								? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
								: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
						}`}
					>
						All
					</button>
					{EXPENSE_CATEGORIES.map((category) => {
						const active = feed.selectedCategory === category.id;
						return (
							<button
								key={category.id}
								type="button"
								aria-pressed={active}
								onClick={() => feed.setSelectedCategory(category.id)}
								className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
									active
										? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
										: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
								}`}
							>
								<FontAwesomeIcon icon={category.icon} className="text-[11px]" />
								<span>{category.label}</span>
							</button>
						);
					})}
				</div>
			</div>

			{feed.actionError ? (
				<ErrorState title="Action blocked" description={feed.actionError} />
			) : null}

			{feed.loading ? (
				<LoadingSkeleton rows={4} label="Loading expenses" />
			) : feed.error ? (
				<ErrorState
					title="Unable to load activity"
					description={feed.error}
					action={
						<SecondaryButton size="sm" onClick={feed.reload}>
							Retry
						</SecondaryButton>
					}
				/>
			) : feed.expenses.length === 0 ? (
				<EmptyState
					icon={faReceipt}
					title="No expenses yet."
					description="No expenses match the selected filters."
					action={
						<PrimaryButton size="sm" onClick={() => openQuickExpense("", null)}>
							Add your first expense
						</PrimaryButton>
					}
				/>
			) : (
				<div className="flex flex-col gap-2.5">
					{feed.expenses.map((expense, index) => (
						<div
							key={expense.id}
							style={{ "--stagger-index": Math.min(index, 8) } as React.CSSProperties}
							className="ss-stagger-item min-w-0"
						>
							<TransactionRow
								icon={getCategoryIcon(expense.category)}
								description={expense.description || expense.category}
								categoryLabel={expense.category}
								date={expense.expense_date}
								amount={formatPaise(expense.amount_minor, currency)}
								onEdit={() => openQuickExpense("", expense)}
								onDelete={() => void feed.handleDelete(expense.id)}
							/>
						</div>
					))}
					{feed.expenses.length < feed.totalCount ? (
						<SecondaryButton
							fullWidth
							size="sm"
							disabled={feed.loadingMore}
							onClick={feed.loadMore}
						>
							{feed.loadingMore ? "Loading..." : "Load more"}
						</SecondaryButton>
					) : null}
				</div>
			)}
		</div>
	);
}

export function MobileBudgetView() {
	return (
		<MobileAppShell>
			<MobileBudgetContent />
		</MobileAppShell>
	);
}

function MobileBudgetContent() {
	const {
		periodMonth,
		setPeriodMonth,
		summary,
		saveBudget,
		createCommitment,
		updateCommitment,
		deleteCommitment,
		payCommitment,
		unpayCommitment,
	} = useFinance();

	const currency = summary?.profile.currency ?? "INR";
	const todayDate =
		summary?.todayDate ?? getTodayDateInTimeZone(summary?.profile.timezone ?? DEFAULT_TIMEZONE);

	const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
	const [budgetDraft, setBudgetDraft] = useState("");
	const [budgetBusy, setBudgetBusy] = useState(false);
	const [budgetError, setBudgetError] = useState<string | null>(null);

	const [commitmentSheetOpen, setCommitmentSheetOpen] = useState(false);
	const [editingCommitment, setEditingCommitment] = useState<CommitmentRow | null>(null);
	const [cName, setCName] = useState("");
	const [cAmount, setCAmount] = useState("");
	const [cCategory, setCCategory] = useState<ExpenseCategory>("Housing");
	const [cDueDate, setCDueDate] = useState(todayDate);
	const [cBusy, setCBusy] = useState(false);
	const [cError, setCError] = useState<string | null>(null);

	const [payTarget, setPayTarget] = useState<CommitmentRow | null>(null);
	const [linkExpenseId, setLinkExpenseId] = useState("");
	const [rowBusy, setRowBusy] = useState(false);
	const [rowError, setRowError] = useState<string | null>(null);
	const linkSelectId = useId();

	const budgetMinor = summary?.budget ? Number(summary.budget.amount_minor) : null;
	const safeInfo = describeSafeToSpend(
		summary?.safeToSpend.safeToSpendMinor ?? null,
		currency,
		summary?.monthlyExpenseTotalMinor ?? 0,
		summary?.unpaidCommitmentTotalMinor ?? 0,
	);

	const daily = summary?.dailyAllowance;
	const dailyValue =
		daily?.amountMinor !== null && daily?.amountMinor !== undefined
			? formatPaise(daily.amountMinor, currency)
			: daily?.status === "past"
				? "Past month"
				: "Not set";

	const progressPercent =
		budgetMinor === null
			? null
			: budgetMinor === 0
				? 100
				: (((summary?.monthlyExpenseTotalMinor ?? 0) + (summary?.unpaidCommitmentTotalMinor ?? 0)) *
						100) /
					budgetMinor;

	const openBudgetEditor = () => {
		setBudgetError(null);
		setBudgetDraft(budgetMinor !== null ? paiseToEditableString(budgetMinor) : "");
		setBudgetSheetOpen(true);
	};

	const openCommitmentEditor = (row: CommitmentRow | null) => {
		setCError(null);
		setEditingCommitment(row);
		if (row) {
			setCName(row.name);
			setCAmount(paiseToEditableString(row.amount_minor));
			setCCategory(row.category);
			setCDueDate(row.due_date);
		} else {
			setCName("");
			setCAmount("");
			setCCategory("Housing");
			setCDueDate(periodMonth);
		}
		setCommitmentSheetOpen(true);
	};

	const handleBudgetSave = async () => {
		setBudgetError(null);
		const parsed = parseRupeesToPaise(budgetDraft, { allowZero: true });
		if (parsed === null) {
			setBudgetError("Enter a valid non-negative budget amount.");
			return;
		}
		setBudgetBusy(true);
		try {
			await saveBudget({ periodMonth, amountMinor: parsed });
			setBudgetSheetOpen(false);
		} catch (err) {
			setBudgetError(err instanceof Error ? err.message : "Unable to save budget.");
		} finally {
			setBudgetBusy(false);
		}
	};

	const handleCommitmentSave = async () => {
		setCError(null);
		if (!cName.trim()) {
			setCError("Commitment name is required.");
			return;
		}
		const amountMinor = parseRupeesToPaise(cAmount);
		if (amountMinor === null) {
			setCError("Enter a valid positive commitment amount.");
			return;
		}
		if (!isValidIsoDate(cDueDate)) {
			setCError("Select a valid due date.");
			return;
		}
		setCBusy(true);
		try {
			if (editingCommitment) {
				await updateCommitment(editingCommitment.id, {
					name: cName.trim(),
					amountMinor: editingCommitment.status === "paid" ? undefined : amountMinor,
					category: cCategory,
					dueDate: cDueDate,
				});
			} else {
				await createCommitment({
					periodMonth,
					name: cName.trim(),
					amountMinor,
					category: cCategory,
					dueDate: cDueDate,
				});
			}
			setCommitmentSheetOpen(false);
		} catch (err) {
			setCError(err instanceof Error ? err.message : "Unable to save commitment.");
		} finally {
			setCBusy(false);
		}
	};

	const eligibleExpensesForPay =
		payTarget && summary
			? summary.recentExpenses.filter(
					(exp) => !exp.linked_commitment_id && exp.amount_minor === payTarget.amount_minor,
				)
			: [];

	return (
		<>
			<div className="flex flex-col gap-4">
				<div className="border-b border-[var(--border)] pb-3">
					<SectionHeader
						title="Budget"
						subtitle={
							daily?.status === "current"
								? `${formatMonthLabel(periodMonth)} · ${daily.remainingDays} day(s) left`
								: formatMonthLabel(periodMonth)
						}
						action={
							<div className="flex items-center gap-1.5">
								{summary?.currentMonth && periodMonth !== summary.currentMonth ? (
									<SecondaryButton size="sm" onClick={() => setPeriodMonth(summary.currentMonth)}>
										Current
									</SecondaryButton>
								) : null}
								<IconButton
									icon={faChevronLeft}
									label="Previous month"
									size="sm"
									onClick={() => setPeriodMonth(shiftPeriodMonth(periodMonth, -1))}
								/>
								<IconButton
									icon={faChevronRight}
									label="Next month"
									size="sm"
									onClick={() => setPeriodMonth(shiftPeriodMonth(periodMonth, 1))}
								/>
							</div>
						}
					/>
				</div>

				<FinancialSummaryCard
					title="Monthly budget"
					primaryValue={budgetMinor !== null ? formatPaise(budgetMinor, currency) : undefined}
					emptyLabel="No budget set"
					supportingText={
						budgetMinor !== null
							? `Recorded spending: ${formatPaise(summary?.monthlyExpenseTotalMinor ?? 0, currency)}`
							: "Set a monthly limit for this month."
					}
					action={
						<PrimaryButton size="sm" onClick={openBudgetEditor}>
							{budgetMinor !== null ? "Edit budget" : "Set budget"}
						</PrimaryButton>
					}
				/>

				<div className="grid grid-cols-2 gap-3">
					<SummaryMetric
						label="Safe to spend"
						value={safeInfo.value}
						emptyLabel="Not set"
						icon={faWallet}
					/>
					<SummaryMetric
						label={daily?.status === "future" ? "Daily est." : "Daily allowance"}
						value={dailyValue}
						emptyLabel="Not set"
						icon={faCalendar}
					/>
				</div>

				<BudgetProgress
					label="Spent and reserved"
					percent={progressPercent}
					emptyText="Set a monthly budget to see usage progress."
				/>

				{budgetMinor !== null ? (
					<div className="ss-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 text-xs">
						<span className="text-[var(--text-muted)]">
							Spent:{" "}
							<strong className="tabular-nums text-[var(--text)]">
								{formatPaise(summary?.monthlyExpenseTotalMinor ?? 0, currency)}
							</strong>
						</span>
						<span className="text-[var(--text-muted)]">
							Reserved:{" "}
							<strong className="tabular-nums text-[var(--text)]">
								{formatPaise(summary?.unpaidCommitmentTotalMinor ?? 0, currency)}
							</strong>
						</span>
						<span className="text-[var(--text-muted)]">
							Paid bills:{" "}
							<strong className="tabular-nums text-[var(--text)]">
								{formatPaise(summary?.paidCommitmentTotalMinor ?? 0, currency)}
							</strong>
						</span>
					</div>
				) : null}

				<section className="border-t border-[var(--border)] pt-4">
					<SectionHeader
						title="Reserved commitments"
						subtitle={`Unpaid: ${formatPaise(summary?.unpaidCommitmentTotalMinor ?? 0, currency)}`}
						action={
							<PrimaryButton size="sm" onClick={() => openCommitmentEditor(null)}>
								<FontAwesomeIcon icon={faPlus} className="text-xs" />
								<span>Add</span>
							</PrimaryButton>
						}
					/>
					{rowError ? (
						<div className="mt-3">
							<ErrorState title="Commitment action failed" description={rowError} />
						</div>
					) : null}
					<div className="mt-3 flex flex-col gap-2">
						{summary && summary.commitments.length > 0 ? (
							summary.commitments.map((item) => (
								<CommitmentRowCard
									key={item.id}
									label={item.name}
									icon={getCategoryIcon(item.category)}
									status={item.status === "paid" ? "Paid" : "Unpaid"}
									amountLabel={formatPaise(item.amount_minor, currency)}
									subtitle={`Due ${item.due_date}`}
									busy={rowBusy}
									onPay={() => {
										setRowError(null);
										setLinkExpenseId("");
										setPayTarget(item);
									}}
									onUnpay={() => {
										setRowError(null);
										setRowBusy(true);
										void unpayCommitment(item.id, true)
											.catch((err) =>
												setRowError(
													err instanceof Error ? err.message : "Unable to reverse payment.",
												),
											)
											.finally(() => setRowBusy(false));
									}}
									onEdit={() => openCommitmentEditor(item)}
									onDelete={() => {
										setRowError(null);
										setRowBusy(true);
										void deleteCommitment(item.id)
											.catch((err) =>
												setRowError(
													err instanceof Error ? err.message : "Unable to delete commitment.",
												),
											)
											.finally(() => setRowBusy(false));
									}}
								/>
							))
						) : (
							<EmptyState
								icon={faWallet}
								title="No commitments yet"
								description="Add rent, bills, or recharge obligations to reserve them from Safe-to-Spend."
							/>
						)}
					</div>
				</section>
			</div>

			<BottomSheet
				open={budgetSheetOpen}
				onClose={() => {
					if (!budgetBusy) setBudgetSheetOpen(false);
				}}
				title={`Set budget · ${formatMonthLabel(periodMonth)}`}
			>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						void handleBudgetSave();
					}}
					className="flex flex-col gap-4"
				>
					<AmountField
						label="Monthly limit"
						placeholder="10000"
						value={budgetDraft}
						disabled={budgetBusy}
						onChange={(event) => setBudgetDraft(event.target.value)}
					/>
					{budgetError ? <ErrorState title="Invalid budget" description={budgetError} /> : null}
					<div className="ss-divider-top flex items-center justify-end gap-2 pt-3">
						<SecondaryButton
							size="sm"
							onClick={() => setBudgetSheetOpen(false)}
							disabled={budgetBusy}
						>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={budgetBusy}>
							{budgetBusy ? "Saving..." : "Save budget"}
						</PrimaryButton>
					</div>
				</form>
			</BottomSheet>

			<BottomSheet
				open={commitmentSheetOpen}
				onClose={() => {
					if (!cBusy) setCommitmentSheetOpen(false);
				}}
				title={editingCommitment ? "Edit commitment" : "Add commitment"}
			>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						void handleCommitmentSave();
					}}
					className="flex flex-col gap-4"
				>
					<TextField
						label="Name"
						placeholder="Rent, Electricity, Recharge"
						value={cName}
						disabled={cBusy}
						onChange={(event) => setCName(event.target.value)}
					/>
					<AmountField
						label="Amount"
						placeholder="6500"
						value={cAmount}
						disabled={cBusy || editingCommitment?.status === "paid"}
						onChange={(event) => setCAmount(event.target.value)}
					/>
					<CategorySelector
						value={cCategory}
						onChange={(val) => setCCategory(val as ExpenseCategory)}
					/>
					<DateInput
						label="Due date"
						value={cDueDate}
						disabled={cBusy}
						onChange={(event) => setCDueDate(event.target.value)}
					/>
					{cError ? <ErrorState title="Unable to save" description={cError} /> : null}
					<div className="ss-divider-top flex items-center justify-end gap-2 pt-3">
						<SecondaryButton
							size="sm"
							onClick={() => setCommitmentSheetOpen(false)}
							disabled={cBusy}
						>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={cBusy}>
							{cBusy ? "Saving..." : "Save commitment"}
						</PrimaryButton>
					</div>
				</form>
			</BottomSheet>

			<BottomSheet
				open={Boolean(payTarget)}
				onClose={() => {
					if (!rowBusy) setPayTarget(null);
				}}
				title={payTarget ? `Pay ${payTarget.name}` : "Pay commitment"}
				description="Marks this commitment paid and records the expense once without counting it twice."
			>
				{payTarget ? (
					<div className="flex flex-col gap-4">
						<p className="text-xs text-[var(--text-muted)]">
							Amount:{" "}
							<strong className="text-[var(--text)]">
								{formatPaise(payTarget.amount_minor, currency)}
							</strong>
						</p>
						{eligibleExpensesForPay.length > 0 ? (
							<div className="flex flex-col gap-1.5">
								<label
									htmlFor={linkSelectId}
									className="font-primary text-xs font-semibold uppercase text-[var(--text)]"
								>
									Payment source
								</label>
								<select
									id={linkSelectId}
									value={linkExpenseId}
									onChange={(event) => setLinkExpenseId(event.target.value)}
									className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
								>
									<option value="">Create new payment expense</option>
									{eligibleExpensesForPay.map((exp) => (
										<option key={exp.id} value={exp.id}>
											Link existing: {exp.description || exp.category} ({exp.expense_date})
										</option>
									))}
								</select>
							</div>
						) : null}
						{rowError ? <ErrorState title="Payment failed" description={rowError} /> : null}
						<div className="ss-divider-top flex justify-end gap-2 pt-3">
							<SecondaryButton size="sm" onClick={() => setPayTarget(null)} disabled={rowBusy}>
								Cancel
							</SecondaryButton>
							<PrimaryButton
								size="sm"
								disabled={rowBusy}
								onClick={() => {
									setRowError(null);
									setRowBusy(true);
									void payCommitment(payTarget.id, {
										expenseDate: todayDate,
										existingExpenseId: linkExpenseId || undefined,
									})
										.then(() => setPayTarget(null))
										.catch((err) =>
											setRowError(err instanceof Error ? err.message : "Unable to pay commitment."),
										)
										.finally(() => setRowBusy(false));
								}}
							>
								{rowBusy ? "Recording..." : "Confirm payment"}
							</PrimaryButton>
						</div>
					</div>
				) : null}
			</BottomSheet>
		</>
	);
}

const PHONE_SUGGESTIONS = [
	"Where did I spend most?",
	"What can I spend today?",
	"How is my budget?",
] as const;

export function MobileInsightsView() {
	return (
		<MobileAppShell>
			<MobileInsightsContent />
		</MobileAppShell>
	);
}

function MobileInsightsContent() {
	const { summary, periodMonth } = useFinance();
	const [question, setQuestion] = useState("");
	const currency = summary?.profile.currency ?? "INR";
	const ai = useInsightsAi(
		periodMonth,
		Boolean(summary?.monthExpenses.length),
		JSON.stringify(summary?.categoryBreakdown),
	);

	const weeklyTotal = summary?.weeklyExpenseTotalMinor ?? 0;
	const monthlyTotal = summary?.monthlyExpenseTotalMinor ?? 0;
	const prevMonthTotal = summary?.previousMonthExpenseTotalMinor ?? 0;
	const monthDelta = monthlyTotal - prevMonthTotal;
	const categories = summary?.categoryBreakdown.items ?? [];

	return (
		<div className="flex flex-col gap-4">
			<div className="border-b border-[var(--border)] pb-3">
				<SectionHeader
					title="Insights"
					subtitle={
						summary ? `Week ${summary.weekRange.start} to ${summary.weekRange.end}` : undefined
					}
				/>
			</div>

			<div className="grid grid-cols-2 gap-3">
				<SummaryMetric
					label="This week"
					value={formatPaise(weeklyTotal, currency)}
					icon={faChartSimple}
				/>
				<SummaryMetric
					label="This month"
					value={formatPaise(monthlyTotal, currency)}
					icon={faCalendar}
				/>
			</div>

			<SummaryMetric
				label="Vs last month"
				value={
					prevMonthTotal === 0 && monthlyTotal === 0
						? "No data"
						: `${monthDelta >= 0 ? "+" : ""}${formatPaise(monthDelta, currency)}`
				}
			/>

			<SpendingByDay />
			<MonthlyRecapCard />
			<CategoryChartContainer title="Category breakdown" hasData={categories.length > 0}>
				<div className="flex flex-col gap-3">
					{categories.map((item) => (
						<div key={item.category} className="flex flex-col gap-1">
							<div className="flex items-center justify-between text-xs">
								<span className="font-primary flex items-center gap-2 font-semibold text-[var(--text)]">
									<FontAwesomeIcon icon={getCategoryIcon(item.category)} />
									<span>{item.category}</span>
								</span>
								<span className="tabular-nums text-[var(--text-muted)]">
									{formatPaise(item.amountMinor, currency)} ({item.sharePercent}%)
								</span>
							</div>
							<div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
								<div
									className="ss-bar-grow h-full rounded-full bg-[var(--accent)]"
									style={{ width: `${Math.min(100, item.sharePercent)}%` }}
								/>
							</div>
						</div>
					))}
				</div>
			</CategoryChartContainer>

			<InsightCard
				title="Spending observations"
				description={
					ai.observations?.headline ??
					"Grounded summary highlights based on your current month's ledger."
				}
				observations={ai.observations?.observations}
				loading={ai.observationsLoading}
				error={ai.observationsError}
				statusLabel={ai.observations ? "Updated" : undefined}
				statusTone={ai.observations ? "positive" : "neutral"}
				onRefresh={() => void ai.loadObservations()}
			/>

			<section className="ss-surface rounded-3xl p-4">
				<div className="mb-3 flex items-center justify-between gap-2">
					<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
						Ask SmartSpend
					</h2>
				</div>
				<div className="mb-3 flex flex-wrap gap-1.5">
					{PHONE_SUGGESTIONS.map((chip) => (
						<SuggestionChip
							key={chip}
							label={chip}
							disabled={ai.asking}
							selected={question === chip}
							onSelect={(selectedChip) => {
								setQuestion(selectedChip);
								void ai.askQuestion(selectedChip).then((ok) => {
									if (ok) setQuestion("");
								});
							}}
						/>
					))}
				</div>
				<AssistantInput
					value={question}
					onChange={setQuestion}
					loading={ai.asking}
					onSubmit={() => {
						void ai.askQuestion(question).then((ok) => {
							if (ok) setQuestion("");
						});
					}}
				/>
				{ai.askError ? (
					<div className="mt-3">
						<ErrorState title="Assistant error" description={ai.askError} />
					</div>
				) : null}
				<div className="mt-3 flex flex-col gap-2.5">
					{ai.messages.length > 0 ? (
						ai.messages.map((turn) => (
							<AssistantMessage
								key={turn.id}
								role={turn.role}
								content={turn.content}
								highlights={turn.highlights}
							/>
						))
					) : (
						<EmptyState
							icon={faWandMagicSparkles}
							title="Ask about your budget"
							description="Answers use your current month's budget, commitments, and expenses."
						/>
					)}
				</div>
			</section>
		</div>
	);
}

export function MobileSettingsView() {
	return (
		<MobileAppShell>
			<MobileSettingsContent />
		</MobileAppShell>
	);
}

function MobileSettingsContent() {
	const router = useRouter();
	const { summary, updateProfile, signOut } = useFinance();
	const [displayName, setDisplayName] = useState("");
	const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
	const [saving, setSaving] = useState(false);
	const [signingOut, setSigningOut] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (summary?.profile) {
			setDisplayName(summary.profile.display_name);
			setTimezone(summary.profile.timezone || DEFAULT_TIMEZONE);
		}
	}, [summary?.profile]);

	return (
		<div className="flex flex-col gap-4">
			<div className="border-b border-[var(--border)] pb-3">
				<SectionHeader title="Settings" />
			</div>

			<section className="ss-surface rounded-3xl p-4">
				<div className="flex items-center gap-2.5">
					<FontAwesomeIcon icon={faUser} className="text-xs text-[var(--text-muted)]" />
					<div className="min-w-0">
						<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">Account</p>
						<p className="truncate text-xs text-[var(--text-muted)]">
							{summary?.email ?? "Authenticated user"}
						</p>
					</div>
				</div>
				<form
					onSubmit={(event) => {
						event.preventDefault();
						setError(null);
						setMessage(null);
						setSaving(true);
						void updateProfile({ displayName, timezone })
							.then(() => setMessage("Profile updated."))
							.catch((err) =>
								setError(err instanceof Error ? err.message : "Unable to update profile."),
							)
							.finally(() => setSaving(false));
					}}
					className="mt-4 flex flex-col gap-3"
				>
					<TextField
						label="Display name"
						value={displayName}
						disabled={saving}
						onChange={(event) => setDisplayName(event.target.value)}
						placeholder="Your name"
					/>
					{error ? <ErrorState title="Update failed" description={error} /> : null}
					{message ? <p className="text-xs text-[var(--positive)]">{message}</p> : null}
					<PrimaryButton type="submit" size="sm" disabled={saving}>
						{saving ? "Saving..." : "Save profile"}
					</PrimaryButton>
				</form>
			</section>

			<section className="ss-surface rounded-3xl p-4">
				<div className="mb-3 flex items-center justify-between">
					<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">Appearance</p>
					<StatusPill tone="positive">Active</StatusPill>
				</div>
				<ThemeToggle variant="segmented" />
			</section>

			<section className="ss-surface rounded-3xl p-4">
				<div className="flex items-center justify-between gap-2">
					<div className="flex items-center gap-2.5">
						<FontAwesomeIcon icon={faSliders} className="text-xs text-[var(--text-muted)]" />
						<div>
							<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">
								Currency & Timezone
							</p>
							<p className="text-[11px] text-[var(--text-muted)]">
								{summary?.profile.currency ?? "INR"} · {timezone}
							</p>
						</div>
					</div>
				</div>
			</section>

			<section className="ss-surface rounded-3xl p-4">
				<div className="flex items-start gap-2.5">
					<FontAwesomeIcon
						icon={faShieldHalved}
						className="mt-0.5 text-xs text-[var(--text-muted)]"
					/>
					<div>
						<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">Privacy</p>
						<p className="mt-1 text-xs text-[var(--text-muted)]">
							Your expenses, budgets, and commitments are private to your signed-in account.
						</p>
					</div>
				</div>
			</section>

			<SecondaryButton
				fullWidth
				disabled={signingOut}
				onClick={() => {
					setSigningOut(true);
					void signOut().finally(() => {
						router.replace("/auth");
						router.refresh();
					});
				}}
			>
				<FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
				<span>{signingOut ? "Signing out..." : "Sign out"}</span>
			</SecondaryButton>
		</div>
	);
}
