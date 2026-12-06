"use client";

import { EXPENSE_CATEGORIES } from "@/lib/tokens";
import {
	faArrowRight,
	faBolt,
	faCalendar,
	faChartSimple,
	faHouse,
	faMagnifyingGlass,
	faMicrophone,
	faPhone,
	faPlus,
	faReceipt,
	faRightFromBracket,
	faShieldHalved,
	faSliders,
	faTag,
	faUser,
	faWallet,
	faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useId, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AssistantInput, InsightCard, SuggestionChip } from "@/components/ai/AssistantPresentation";
import { DesktopAppShell } from "@/components/desktop/DesktopAppShell";
import {
	BudgetProgress,
	CategoryChartContainer,
	CommitmentRow,
	FinancialSummaryCard,
	SummaryMetric,
} from "@/components/financial/FinancialDisplay";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, TextField } from "@/components/ui/Inputs";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, SectionHeader, StatusPill } from "@/components/ui/States";

export function DesktopHomeView() {
	const [quickText, setQuickText] = useState("");
	const [voiceNotice, setVoiceNotice] = useState(false);
	const quickInputId = useId();

	return (
		<DesktopAppShell>
			{({ openQuickExpense }) => (
				<div className="flex flex-col gap-8">
					<div className="grid grid-cols-12 items-start gap-8">
						{/* Desktop Logged-In Sketch (Image 5 bottom): Pill Text input -> "Or" -> Wide Mic pill */}
						<section className="ss-surface col-span-7 rounded-3xl p-7">
							<SectionHeader
								title="Quick expense"
								subtitle="Type in local language (English / Hinglish) or prepare manual details."
								action={<StatusPill>Phase 1 PC UI</StatusPill>}
							/>

							<form
								onSubmit={(event) => {
									event.preventDefault();
									openQuickExpense(quickText.trim());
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
								<span className="ss-divider-top flex-1" />
								<span className="font-display text-sm font-bold uppercase text-[var(--text-muted)]">
									Or
								</span>
								<span className="ss-divider-top flex-1" />
							</div>

							{/* Wide horizontal oval Mic pill button (Image 5 bottom) */}
							<button
								type="button"
								aria-disabled="true"
								onClick={() => setVoiceNotice((prev) => !prev)}
								aria-label="Say expense in local language (Unavailable until Phase 3)"
								className="ss-pressable ss-focus flex w-full items-center gap-4 rounded-full border border-dashed border-[var(--border-dashed)] bg-[var(--surface-2)] px-6 py-4 text-left hover:text-[var(--text)]"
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
											? "Speech transcription is disabled in Phase 1. Microphone permission is not requested."
											: "English & Hinglish voice parsing connects in Phase 3."}
									</p>
								</div>
							</button>
						</section>

						{/* Right PC financial capacity panel */}
						<div className="col-span-5 flex flex-col gap-5">
							<FinancialSummaryCard
								title="Safe to spend"
								emptyLabel="Set your budget"
								supportingText="Configure your monthly cap and commitments in Budget."
								action={
									<Link
										href="/budget"
										className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
									>
										Set budget
									</Link>
								}
							/>
							<BudgetProgress label="Budget overview" percent={null} />
						</div>
					</div>

					<section className="ss-divider-top pt-6">
						<SectionHeader
							title="Recent expenses"
							action={
								<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
									<FontAwesomeIcon icon={faPlus} className="text-xs" />
									<span>Add expense</span>
								</PrimaryButton>
							}
						/>
						<div className="mt-4">
							<EmptyState
								icon={faReceipt}
								title="No expenses yet."
								description="Real expenses load from Supabase in Phase 2."
								action={
									<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
										Add your first expense
									</PrimaryButton>
								}
							/>
						</div>
					</section>
				</div>
			)}
		</DesktopAppShell>
	);
}

const PERIOD_OPTIONS = ["This month", "This week", "All"] as const;

export function DesktopActivityView() {
	const [period, setPeriod] = useState<(typeof PERIOD_OPTIONS)[number]>("This month");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategory, setSelectedCategory] = useState("all");
	const searchId = useId();
	const periodId = useId();

	return (
		<DesktopAppShell>
			{({ openQuickExpense }) => (
				<div className="flex flex-col gap-6">
					<div className="ss-divider-bottom pb-5">
						<SectionHeader
							title="Activity"
							subtitle="Filter and review expenses across periods and categories."
							action={
								<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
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
									value={searchQuery}
									onChange={(event) => setSearchQuery(event.target.value)}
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

						<div className="mt-3 flex flex-wrap gap-2">
							<button
								type="button"
								aria-pressed={selectedCategory === "all"}
								onClick={() => setSelectedCategory("all")}
								className={`ss-pressable ss-focus font-primary min-h-9 rounded-full border px-4 text-xs font-semibold ${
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

					<EmptyState
						icon={faReceipt}
						title="No expenses yet."
						description={`No recorded transactions for "${period}".`}
						action={
							<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
								Add your first expense
							</PrimaryButton>
						}
					/>
				</div>
			)}
		</DesktopAppShell>
	);
}

const COMMITMENT_TEMPLATES = [
	{ label: "Rent", icon: faHouse },
	{ label: "Bills", icon: faBolt },
	{ label: "Recharge", icon: faPhone },
	{ label: "Other", icon: faTag },
] as const;

export function DesktopBudgetView() {
	const [modalOpen, setModalOpen] = useState(false);
	const [budgetDraft, setBudgetDraft] = useState("");
	const [commitmentDraft, setCommitmentDraft] = useState("");

	return (
		<DesktopAppShell>
			<div className="flex flex-col gap-6">
				<div className="ss-divider-bottom pb-4">
					<SectionHeader
						title="Budget"
						subtitle="Monthly limit, reserved commitments, and daily allowance."
						action={
							<PrimaryButton size="sm" onClick={() => setModalOpen(true)}>
								Set budget
							</PrimaryButton>
						}
					/>
				</div>

				<div className="grid grid-cols-12 items-start gap-6">
					<div className="col-span-5 flex flex-col gap-5">
						<FinancialSummaryCard
							title="Monthly budget"
							emptyLabel="No budget set"
							supportingText="Budget calculation and storage connect in Phase 2."
							action={
								<PrimaryButton size="sm" onClick={() => setModalOpen(true)}>
									Set budget
								</PrimaryButton>
							}
						/>
						<BudgetProgress label="Spending progress" percent={null} />
					</div>

					<div className="col-span-7 flex flex-col gap-5">
						<div className="grid grid-cols-2 gap-4">
							<SummaryMetric label="Safe-to-spend amount" emptyLabel="Not set" icon={faWallet} />
							<SummaryMetric label="Daily allowance" emptyLabel="Not set" icon={faCalendar} />
						</div>

						<section className="ss-surface rounded-3xl p-5">
							<SectionHeader
								title="Reserved commitments"
								subtitle="Category structure preview (no saved records)."
								action={<StatusPill>Structure preview</StatusPill>}
							/>
							<div className="mt-4 grid grid-cols-2 gap-3">
								{COMMITMENT_TEMPLATES.map((item) => (
									<CommitmentRow
										key={item.label}
										label={item.label}
										icon={item.icon}
										status="Unpaid"
										amountLabel="Not configured"
									/>
								))}
							</div>
						</section>
					</div>
				</div>
			</div>

			<Modal
				open={modalOpen}
				onClose={() => setModalOpen(false)}
				title="Set monthly budget"
				description="Phase 1 desktop dialog layout. Persistence connects to Supabase in Phase 2."
			>
				<form
					onSubmit={(event) => {
						event.preventDefault();
					}}
					className="flex flex-col gap-4"
				>
					<AmountField
						label="Monthly limit"
						placeholder="0.00"
						value={budgetDraft}
						onChange={(event) => setBudgetDraft(event.target.value)}
					/>
					<TextField
						label="Commitment note (optional)"
						placeholder="Rent, mess, recharge"
						value={commitmentDraft}
						onChange={(event) => setCommitmentDraft(event.target.value)}
					/>
					<div className="ss-divider-top flex items-center justify-between gap-2 pt-4">
						<StatusPill tone="warning">Awaiting Phase 2</StatusPill>
						<div className="flex gap-2">
							<SecondaryButton size="sm" onClick={() => setModalOpen(false)}>
								Close
							</SecondaryButton>
							<PrimaryButton type="submit" size="sm" disabled>
								Save budget
							</PrimaryButton>
						</div>
					</div>
				</form>
			</Modal>
		</DesktopAppShell>
	);
}

const DESKTOP_SUGGESTIONS = [
	"Where did I spend most?",
	"What can I spend today?",
	"How is my budget?",
] as const;

export function DesktopInsightsView() {
	const [question, setQuestion] = useState("");

	return (
		<DesktopAppShell>
			<div className="flex flex-col gap-6">
				<div className="ss-divider-bottom pb-4">
					<SectionHeader
						title="Insights"
						subtitle="Spending summary, category breakdown, and Ask SmartSpend."
					/>
				</div>

				<div className="grid grid-cols-12 items-start gap-6">
					<div className="col-span-7 flex flex-col gap-5">
						<div className="grid grid-cols-2 gap-4">
							<SummaryMetric
								label="Spending summary"
								emptyLabel="No data yet"
								icon={faChartSimple}
							/>
							<SummaryMetric label="Period comparison" emptyLabel="No data yet" icon={faCalendar} />
						</div>
						<CategoryChartContainer title="Category breakdown" hasData={false} />
					</div>

					<div className="col-span-5 flex flex-col gap-5">
						<InsightCard
							title="AI observations"
							description="Verified spending observations connect to Gemini in Phase 3."
						/>
						<section className="ss-surface rounded-3xl p-5">
							<div className="ss-divider-bottom mb-4 flex items-center justify-between gap-2 pb-3">
								<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Ask SmartSpend
								</h2>
								<StatusPill tone="warning">Phase 3</StatusPill>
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
									title="Assistant awaits Phase 3"
									description="No simulated AI replies are generated in Phase 1."
								/>
							</div>
						</section>
					</div>
				</div>
			</div>
		</DesktopAppShell>
	);
}

export function DesktopSettingsView() {
	return (
		<DesktopAppShell>
			<div className="flex flex-col gap-6">
				<div className="ss-divider-bottom pb-4">
					<SectionHeader
						title="Account & Settings"
						subtitle="Click Home in the top pill to return to the workspace."
					/>
				</div>

				<div className="grid grid-cols-12 items-start gap-6">
					<div className="col-span-7 flex flex-col gap-5">
						<section className="ss-surface rounded-3xl p-6">
							<div className="flex items-center justify-between gap-3">
								<div className="flex items-center gap-3">
									<span
										aria-hidden="true"
										className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm"
									>
										<FontAwesomeIcon icon={faUser} />
									</span>
									<div>
										<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
											Account
										</h2>
										<p className="mt-0.5 text-xs text-[var(--text-muted)]">
											Not signed in. Supabase Auth connects in Phase 2.
										</p>
									</div>
								</div>
								<Link
									href="/auth"
									className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-xs font-semibold text-[var(--text)]"
								>
									Open Sign In UI
								</Link>
							</div>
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
										Budget preferences
									</h2>
								</div>
								<StatusPill>Phase 2</StatusPill>
							</div>
							<p className="mt-2 text-xs text-[var(--text-muted)]">
								Currency and cycle reset day persist remotely in Phase 2.
							</p>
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
										No transactions or profile data are stored or sent during Phase 1.
									</p>
								</div>
							</div>
						</section>

						<SecondaryButton fullWidth disabled>
							<FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
							<span>Sign out (Awaiting Phase 2)</span>
						</SecondaryButton>
					</div>
				</div>
			</div>
		</DesktopAppShell>
	);
}
