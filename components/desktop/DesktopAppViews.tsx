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
import { type ActivityPeriodFilter, useActivityFeed } from "@/lib/finance/use-activity-feed";
import type { CommitmentRow } from "@/lib/supabase/types";
import {
	faArrowRight,
	faCalendar,
	faChartSimple,
	faChevronLeft,
	faChevronRight,
	faMagnifyingGlass,
	faMicrophone,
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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AssistantInput, InsightCard, SuggestionChip } from "@/components/ai/AssistantPresentation";
import { DesktopAppShell } from "@/components/desktop/DesktopAppShell";
import {
	BudgetProgress,
	CategoryChartContainer,
	CommitmentRow as CommitmentRowCard,
	FinancialSummaryCard,
	SummaryMetric,
	TransactionRow,
} from "@/components/financial/FinancialDisplay";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, CategorySelector, DateInput, TextField } from "@/components/ui/Inputs";
import { Modal } from "@/components/ui/Modal";
import {
	EmptyState,
	ErrorState,
	LoadingSkeleton,
	SectionHeader,
	StatusPill,
} from "@/components/ui/States";

function describeDesktopSafeToSpend(
	safeToSpendMinor: number | null,
	currency: string,
	monthlyExpenseMinor: number,
	unpaidCommitmentMinor: number,
): { value?: string; supportingText: string } {
	if (safeToSpendMinor === null) {
		return {
			supportingText: "Configure your monthly cap and commitments in Budget.",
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

export function DesktopHomeView() {
	return (
		<DesktopAppShell>
			{({ openQuickExpense }) => <DesktopHomeContent openQuickExpense={openQuickExpense} />}
		</DesktopAppShell>
	);
}

function DesktopHomeContent({
	openQuickExpense,
}: {
	openQuickExpense: (
		initialText?: string,
		editingExpense?: import("@/lib/supabase/types").ExpenseRow | null,
	) => void;
}) {
	const { summary, deleteExpense } = useFinance();
	const [quickText, setQuickText] = useState("");
	const [voiceNotice, setVoiceNotice] = useState(false);
	const [actionError, setActionError] = useState<string | null>(null);
	const quickInputId = useId();

	const currency = summary?.profile.currency ?? "INR";
	const safeInfo = describeDesktopSafeToSpend(
		summary?.safeToSpend.safeToSpendMinor ?? null,
		currency,
		summary?.monthlyExpenseTotalMinor ?? 0,
		summary?.unpaidCommitmentTotalMinor ?? 0,
	);
	const budgetMinor = summary?.budget ? Number(summary.budget.amount_minor) : null;
	const progressPercent =
		budgetMinor && budgetMinor > 0
			? Math.round(((summary?.monthlyExpenseTotalMinor ?? 0) * 100) / budgetMinor)
			: null;

	return (
		<div className="flex flex-col gap-8">
			<div className="grid grid-cols-12 items-start gap-8">
				<section className="ss-surface col-span-7 rounded-3xl p-7">
					<SectionHeader
						title="Quick expense"
						subtitle="Type an expense note or open the full entry dialog."
					/>

					<form
						onSubmit={(event) => {
							event.preventDefault();
							openQuickExpense(quickText.trim(), null);
						}}
						className="mt-5 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-2 pl-5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]"
					>
						<label htmlFor={quickInputId} className="sr-only">
							Text to add expense in local language
						</label>
						<input
							id={quickInputId}
							type="text"
							value={quickText}
							onChange={(event) => setQuickText(event.target.value)}
							placeholder="₹80 auto fare"
							className="min-w-0 flex-1 bg-transparent py-2 text-base text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
						/>
						<IconButton
							type="submit"
							icon={faArrowRight}
							label="Open expense dialog"
							variant="accent"
							size="md"
						/>
					</form>

					<div className="my-5 flex items-center gap-4">
						<span className="flex-1 border-t border-[var(--border)]" />
						<span className="font-display text-sm font-bold uppercase text-[var(--text-muted)]">
							Or
						</span>
						<span className="flex-1 border-t border-[var(--border)]" />
					</div>

					<button
						type="button"
						aria-disabled="true"
						onClick={() => setVoiceNotice((prev) => !prev)}
						aria-label="Voice expense entry (coming soon)"
						className="ss-pressable ss-focus flex w-full items-center gap-4 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-6 py-4 text-left hover:text-[var(--text)]"
					>
						<span
							aria-hidden="true"
							className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-lg text-[var(--text-muted)]"
						>
							<FontAwesomeIcon icon={faMicrophone} />
						</span>
						<div className="min-w-0">
							<p className="font-primary text-sm font-semibold text-[var(--text)]">
								Say in local language
							</p>
							<p className="mt-0.5 text-xs text-[var(--text-muted)]">
								{voiceNotice
									? "Voice expense capture is coming soon. Type your expense above for now."
									: "Speak in English or Hinglish to capture expenses (coming soon)."}
							</p>
						</div>
					</button>
				</section>

				<div className="col-span-5 flex flex-col gap-5">
					<FinancialSummaryCard
						title="Safe to spend"
						primaryValue={safeInfo.value}
						emptyLabel="Set your budget"
						supportingText={safeInfo.supportingText}
						action={
							<Link
								href="/budget"
								className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
							>
								{budgetMinor !== null ? "Manage" : "Set budget"}
							</Link>
						}
					/>
					<BudgetProgress
						label="Budget overview"
						percent={progressPercent}
						emptyText="Set a monthly budget to track spending progress."
					/>
				</div>
			</div>

			<section className="border-t border-[var(--border)] pt-6">
				<SectionHeader
					title="Recent expenses"
					action={
						<PrimaryButton size="sm" onClick={() => openQuickExpense("", null)}>
							<FontAwesomeIcon icon={faPlus} className="text-xs" />
							<span>Add expense</span>
						</PrimaryButton>
					}
				/>
				{actionError ? (
					<div className="mt-3">
						<ErrorState title="Action blocked" description={actionError} />
					</div>
				) : null}
				<div className="mt-4 flex flex-col gap-2.5">
					{summary && summary.recentExpenses.length > 0 ? (
						summary.recentExpenses.slice(0, 6).map((expense) => (
							<TransactionRow
								key={expense.id}
								icon={getCategoryIcon(expense.category)}
								description={expense.description || expense.category}
								categoryLabel={expense.category}
								date={expense.expense_date}
								amount={formatPaise(expense.amount_minor, currency)}
								onEdit={() => openQuickExpense("", expense)}
								onDelete={() => {
									setActionError(null);
									void deleteExpense(expense.id).catch((err) =>
										setActionError(
											err instanceof Error ? err.message : "Unable to delete expense.",
										),
									);
								}}
							/>
						))
					) : (
						<EmptyState
							icon={faReceipt}
							title="No expenses yet."
							description="Add an expense to see your latest transactions here."
							action={
								<PrimaryButton size="sm" onClick={() => openQuickExpense("", null)}>
									Add your first expense
								</PrimaryButton>
							}
						/>
					)}
				</div>
			</section>
		</div>
	);
}

const PERIOD_LABELS: Array<{ value: ActivityPeriodFilter; label: string }> = [
	{ value: "month", label: "This month" },
	{ value: "week", label: "This week" },
	{ value: "all", label: "All" },
];

export function DesktopActivityView() {
	return (
		<DesktopAppShell>
			{({ openQuickExpense }) => <DesktopActivityContent openQuickExpense={openQuickExpense} />}
		</DesktopAppShell>
	);
}

function DesktopActivityContent({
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
	const currency = summary?.profile.currency ?? "INR";

	return (
		<div className="flex flex-col gap-6">
			<div className="border-b border-[var(--border)] pb-5">
				<SectionHeader
					title="Activity"
					subtitle={
						feed.expenses.length > 0
							? `${feed.totalCount} record(s) · Total ${formatPaise(feed.totalMinor, currency)}`
							: "Filter and review expenses across periods and categories."
					}
					action={
						<PrimaryButton size="sm" onClick={() => openQuickExpense("", null)}>
							<FontAwesomeIcon icon={faPlus} className="text-xs" />
							<span>Add expense</span>
						</PrimaryButton>
					}
				/>

				<div className="mt-5 flex items-center gap-3">
					<div className="flex flex-1 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4">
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

					<div className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4">
						<FontAwesomeIcon
							icon={faCalendar}
							aria-hidden="true"
							className="text-xs text-[var(--text-muted)]"
						/>
						<label htmlFor={periodId} className="sr-only">
							Date period
						</label>
						<select
							id={periodId}
							value={feed.period}
							onChange={(event) => feed.setPeriod(event.target.value as ActivityPeriodFilter)}
							className="font-primary min-h-10 bg-transparent text-xs font-semibold text-[var(--text)] outline-none"
						>
							{PERIOD_LABELS.map((item) => (
								<option key={item.value} value={item.value}>
									{item.label}
								</option>
							))}
						</select>
					</div>
				</div>

				<div className="mt-3 flex flex-wrap gap-2">
					<button
						type="button"
						aria-pressed={feed.selectedCategory === "all"}
						onClick={() => feed.setSelectedCategory("all")}
						className={`ss-pressable ss-focus font-primary min-h-9 rounded-full border px-4 text-xs font-semibold ${
							feed.selectedCategory === "all"
								? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
								: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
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
								className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold ${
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
					{feed.expenses.map((expense) => (
						<TransactionRow
							key={expense.id}
							icon={getCategoryIcon(expense.category)}
							description={expense.description || expense.category}
							categoryLabel={expense.category}
							date={expense.expense_date}
							amount={formatPaise(expense.amount_minor, currency)}
							onEdit={() => openQuickExpense("", expense)}
							onDelete={() => void feed.handleDelete(expense.id)}
						/>
					))}
					{feed.expenses.length < feed.totalCount ? (
						<div className="pt-2">
							<SecondaryButton size="sm" disabled={feed.loadingMore} onClick={feed.loadMore}>
								{feed.loadingMore ? "Loading..." : "Load more"}
							</SecondaryButton>
						</div>
					) : null}
				</div>
			)}
		</div>
	);
}

export function DesktopBudgetView() {
	return (
		<DesktopAppShell>
			<DesktopBudgetContent />
		</DesktopAppShell>
	);
}

function DesktopBudgetContent() {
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

	const [modalOpen, setModalOpen] = useState(false);
	const [budgetDraft, setBudgetDraft] = useState("");
	const [budgetBusy, setBudgetBusy] = useState(false);
	const [budgetError, setBudgetError] = useState<string | null>(null);

	const [commitmentModalOpen, setCommitmentModalOpen] = useState(false);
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
	const safeInfo = describeDesktopSafeToSpend(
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
		budgetMinor && budgetMinor > 0
			? Math.round(((summary?.monthlyExpenseTotalMinor ?? 0) * 100) / budgetMinor)
			: null;

	const openBudgetEditor = () => {
		setBudgetError(null);
		setBudgetDraft(budgetMinor !== null ? paiseToEditableString(budgetMinor) : "");
		setModalOpen(true);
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
		setCommitmentModalOpen(true);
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
			setModalOpen(false);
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
			setCommitmentModalOpen(false);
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
			<div className="flex flex-col gap-6">
				<div className="border-b border-[var(--border)] pb-4">
					<SectionHeader
						title={`Budget · ${formatMonthLabel(periodMonth)}`}
						subtitle="Monthly limit, reserved commitments, and daily allowance."
						action={
							<div className="flex items-center gap-2">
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
								<PrimaryButton size="sm" onClick={openBudgetEditor}>
									{budgetMinor !== null ? "Edit budget" : "Set budget"}
								</PrimaryButton>
							</div>
						}
					/>
				</div>

				<div className="grid grid-cols-12 items-start gap-6">
					<div className="col-span-5 flex flex-col gap-5">
						<FinancialSummaryCard
							title="Monthly budget"
							primaryValue={budgetMinor !== null ? formatPaise(budgetMinor, currency) : undefined}
							emptyLabel="No budget set"
							supportingText={
								budgetMinor !== null
									? `Recorded spending: ${formatPaise(summary?.monthlyExpenseTotalMinor ?? 0, currency)}`
									: "Set a monthly cap for this calendar month."
							}
							action={
								<PrimaryButton size="sm" onClick={openBudgetEditor}>
									{budgetMinor !== null ? "Edit" : "Set budget"}
								</PrimaryButton>
							}
						/>
						<BudgetProgress
							label="Spending progress"
							percent={progressPercent}
							emptyText="Set a monthly budget to see usage progress."
						/>
					</div>

					<div className="col-span-7 flex flex-col gap-5">
						<div className="grid grid-cols-2 gap-4">
							<SummaryMetric
								label="Safe-to-spend amount"
								value={safeInfo.value}
								emptyLabel="Not set"
								icon={faWallet}
							/>
							<SummaryMetric
								label={daily?.status === "future" ? "Daily allowance (est.)" : "Daily allowance"}
								value={dailyValue}
								emptyLabel="Not set"
								icon={faCalendar}
							/>
						</div>

						<section className="ss-surface rounded-3xl p-5">
							<SectionHeader
								title="Reserved commitments"
								subtitle={`Unpaid: ${formatPaise(summary?.unpaidCommitmentTotalMinor ?? 0, currency)} · Paid: ${formatPaise(summary?.paidCommitmentTotalMinor ?? 0, currency)}`}
								action={
									<PrimaryButton size="sm" onClick={() => openCommitmentEditor(null)}>
										<FontAwesomeIcon icon={faPlus} className="text-xs" />
										<span>Add commitment</span>
									</PrimaryButton>
								}
							/>
							{rowError ? (
								<div className="mt-3">
									<ErrorState title="Commitment action failed" description={rowError} />
								</div>
							) : null}
							<div className="mt-4 flex flex-col gap-3">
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
										title="No commitments reserved"
										description="Add rent, bills, or subscriptions for this month."
									/>
								)}
							</div>
						</section>
					</div>
				</div>
			</div>

			<Modal
				open={modalOpen}
				onClose={() => {
					if (!budgetBusy) setModalOpen(false);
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
					<div className="ss-divider-top flex justify-end gap-2 pt-4">
						<SecondaryButton size="sm" onClick={() => setModalOpen(false)} disabled={budgetBusy}>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={budgetBusy}>
							{budgetBusy ? "Saving..." : "Save budget"}
						</PrimaryButton>
					</div>
				</form>
			</Modal>

			<Modal
				open={commitmentModalOpen}
				onClose={() => {
					if (!cBusy) setCommitmentModalOpen(false);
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
					<div className="ss-divider-top flex justify-end gap-2 pt-4">
						<SecondaryButton
							size="sm"
							onClick={() => setCommitmentModalOpen(false)}
							disabled={cBusy}
						>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={cBusy}>
							{cBusy ? "Saving..." : "Save commitment"}
						</PrimaryButton>
					</div>
				</form>
			</Modal>

			<Modal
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
						<div className="ss-divider-top flex justify-end gap-2 pt-4">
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
			</Modal>
		</>
	);
}

const DESKTOP_SUGGESTIONS = [
	"Where did I spend most?",
	"What can I spend today?",
	"How is my budget?",
] as const;

export function DesktopInsightsView() {
	return (
		<DesktopAppShell>
			<DesktopInsightsContent />
		</DesktopAppShell>
	);
}

function DesktopInsightsContent() {
	const { summary } = useFinance();
	const [question, setQuestion] = useState("");
	const currency = summary?.profile.currency ?? "INR";

	const weeklyTotal = summary?.weeklyExpenseTotalMinor ?? 0;
	const monthlyTotal = summary?.monthlyExpenseTotalMinor ?? 0;
	const prevMonthTotal = summary?.previousMonthExpenseTotalMinor ?? 0;
	const monthDelta = monthlyTotal - prevMonthTotal;
	const categories = summary?.categoryBreakdown.items ?? [];

	return (
		<div className="flex flex-col gap-6">
			<div className="border-b border-[var(--border)] pb-4">
				<SectionHeader
					title="Insights"
					subtitle={
						summary
							? `Weekly (Mon–Sun: ${summary.weekRange.start} to ${summary.weekRange.end}) & monthly summary`
							: "Spending summary, category breakdown, and Ask SmartSpend."
					}
				/>
			</div>

			<div className="grid grid-cols-12 items-start gap-6">
				<div className="col-span-7 flex flex-col gap-5">
					<div className="grid grid-cols-3 gap-4">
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
						<SummaryMetric
							label="Vs last month"
							value={
								prevMonthTotal === 0 && monthlyTotal === 0
									? "No data"
									: `${monthDelta >= 0 ? "+" : ""}${formatPaise(monthDelta, currency)}`
							}
						/>
					</div>
					<CategoryChartContainer title="Category breakdown" hasData={categories.length > 0}>
						<div className="flex flex-col gap-3">
							{categories.map((item) => (
								<div key={item.category} className="flex flex-col gap-1.5">
									<div className="flex items-center justify-between text-xs">
										<span className="font-primary flex items-center gap-2 font-semibold text-[var(--text)]">
											<FontAwesomeIcon icon={getCategoryIcon(item.category)} />
											<span>{item.category}</span>
										</span>
										<span className="tabular-nums text-[var(--text-muted)]">
											{formatPaise(item.amountMinor, currency)} ({item.sharePercent}%)
										</span>
									</div>
									<div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
										<div
											className="h-full rounded-full bg-[var(--accent)]"
											style={{ width: `${Math.min(100, item.sharePercent)}%` }}
										/>
									</div>
								</div>
							))}
						</div>
					</CategoryChartContainer>
				</div>

				<div className="col-span-5 flex flex-col gap-5">
					<InsightCard
						title="Spending observations"
						description="Personal spending highlights will appear here once assistant insights are enabled."
					/>
					<section className="ss-surface rounded-3xl p-5">
						<div className="mb-4 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
							<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
								Ask SmartSpend
							</h2>
							<StatusPill>Coming soon</StatusPill>
						</div>
						<div className="mb-4 flex flex-wrap gap-2">
							{DESKTOP_SUGGESTIONS.map((chip) => (
								<SuggestionChip
									key={chip}
									label={chip}
									selected={question === chip}
									onSelect={setQuestion}
								/>
							))}
						</div>
						<AssistantInput value={question} onChange={setQuestion} disabled />
						<div className="mt-4">
							<EmptyState
								icon={faWandMagicSparkles}
								title="Assistant coming soon"
								description="Spending Q&A and tailored budget guidance will be available here soon."
							/>
						</div>
					</section>
				</div>
			</div>
		</div>
	);
}

export function DesktopSettingsView() {
	return (
		<DesktopAppShell>
			<DesktopSettingsContent />
		</DesktopAppShell>
	);
}

function DesktopSettingsContent() {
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
		<div className="flex flex-col gap-6">
			<div className="border-b border-[var(--border)] pb-4">
				<SectionHeader
					title="Account & Settings"
					subtitle="Manage your profile, theme, and account preferences."
				/>
			</div>

			<div className="grid grid-cols-12 items-start gap-6">
				<div className="col-span-7 flex flex-col gap-5">
					<section className="ss-surface rounded-3xl p-6">
						<div className="flex items-center gap-3">
							<span
								aria-hidden="true"
								className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm"
							>
								<FontAwesomeIcon icon={faUser} />
							</span>
							<div className="min-w-0">
								<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Account
								</h2>
								<p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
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
									.then(() => setMessage("Profile saved."))
									.catch((err) =>
										setError(err instanceof Error ? err.message : "Unable to update profile."),
									)
									.finally(() => setSaving(false));
							}}
							className="mt-5 flex flex-col gap-4"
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
							<div>
								<PrimaryButton type="submit" size="sm" disabled={saving}>
									{saving ? "Saving..." : "Save profile"}
								</PrimaryButton>
							</div>
						</form>
					</section>

					<section className="ss-surface rounded-3xl p-6">
						<div className="mb-4 flex items-center justify-between gap-2">
							<div>
								<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Appearance
								</h2>
								<p className="mt-1 text-xs text-[var(--text-muted)]">
									Light, Dark, or System mode persisted locally.
								</p>
							</div>
							<StatusPill tone="positive">Active</StatusPill>
						</div>
						<ThemeToggle variant="segmented" />
					</section>
				</div>

				<div className="col-span-5 flex flex-col gap-5">
					<section className="ss-surface rounded-3xl p-6">
						<div className="flex items-center justify-between gap-2">
							<div className="flex items-center gap-2.5">
								<FontAwesomeIcon icon={faSliders} className="text-xs text-[var(--text-muted)]" />
								<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Currency & Timezone
								</h2>
							</div>
							<StatusPill>{summary?.profile.currency ?? "INR"}</StatusPill>
						</div>
						<p className="mt-2 text-xs text-[var(--text-muted)]">Timezone: {timezone}</p>
					</section>

					<section className="ss-surface rounded-3xl p-6">
						<div className="flex items-start gap-3">
							<FontAwesomeIcon
								icon={faShieldHalved}
								className="mt-0.5 text-xs text-[var(--text-muted)]"
							/>
							<div>
								<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Privacy
								</h2>
								<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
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
			</div>
		</div>
	);
}
