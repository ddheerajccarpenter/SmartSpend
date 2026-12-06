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
import {
	BudgetProgress,
	CategoryChartContainer,
	CommitmentRow,
	FinancialSummaryCard,
	SummaryMetric,
} from "@/components/financial/FinancialDisplay";
import { MobileAppShell } from "@/components/mobile/MobileAppShell";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, TextField } from "@/components/ui/Inputs";
import { EmptyState, SectionHeader, StatusPill } from "@/components/ui/States";

export function MobileHomeView() {
	const [quickText, setQuickText] = useState("");
	const [voiceNotice, setVoiceNotice] = useState(false);
	const quickInputId = useId();

	return (
		<MobileAppShell>
			{({ openQuickExpense }) => (
				<div className="flex flex-col gap-5">
					{/* Phone Logged-In Sketch (Image 3 bottom-left): Text pill at top + "Voice to add." + large circular Mic */}
					<section className="ss-surface rounded-3xl p-4">
						<form
							onSubmit={(event) => {
								event.preventDefault();
								openQuickExpense(quickText.trim());
							}}
							className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1.5 pl-4"
						>
							<label htmlFor={quickInputId} className="sr-only">
								Text to add expenses
							</label>
							<input
								id={quickInputId}
								type="text"
								value={quickText}
								onChange={(event) => setQuickText(event.target.value)}
								placeholder="₹80 auto fare"
								className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
							/>
							<IconButton
								type="submit"
								icon={faArrowRight}
								label="Open quick expense sheet"
								variant="accent"
								size="sm"
							/>
						</form>

						<div className="mt-5 flex flex-col items-center pb-2 text-center">
							<p className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
								Voice to add.
							</p>
							<button
								type="button"
								aria-disabled="true"
								onClick={() => setVoiceNotice((prev) => !prev)}
								aria-label="Voice expense entry (Unavailable until Phase 3)"
								className="ss-pressable ss-focus mt-3 inline-flex h-24 w-24 items-center justify-center rounded-full border border-dashed border-[var(--border-dashed)] bg-[var(--surface-2)] text-3xl text-[var(--text-muted)]"
							>
								<FontAwesomeIcon icon={faMicrophone} />
							</button>
							<p className="mt-2.5 max-w-xs text-[11px] text-[var(--text-muted)]">
								{voiceNotice
									? "Voice capture is unavailable in Phase 1. Microphone permission is not requested."
									: "Awaiting Phase 3 voice integration."}
							</p>
						</div>
					</section>

					<FinancialSummaryCard
						title="Safe to spend"
						emptyLabel="Set your budget"
						supportingText="No budget data connected yet."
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

					<section className="ss-divider-top pt-4">
						<SectionHeader
							title="Recent expenses"
							action={
								<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
									<FontAwesomeIcon icon={faPlus} className="text-xs" />
									<span>Add</span>
								</PrimaryButton>
							}
						/>
						<div className="mt-3">
							<EmptyState
								icon={faReceipt}
								title="No expenses yet."
								description="Tap Add to inspect the expense entry sheet."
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
		</MobileAppShell>
	);
}

const PERIOD_OPTIONS = ["This month", "This week", "All"] as const;

export function MobileActivityView() {
	const [period, setPeriod] = useState<(typeof PERIOD_OPTIONS)[number]>("This month");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedCategory, setSelectedCategory] = useState("all");
	const searchId = useId();
	const periodId = useId();

	return (
		<MobileAppShell>
			{({ openQuickExpense }) => (
				<div className="flex flex-col gap-4">
					<div className="ss-divider-bottom pb-4">
						<SectionHeader
							title="Activity"
							action={
								<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
									<FontAwesomeIcon icon={faPlus} className="text-xs" />
									<span>Add</span>
								</PrimaryButton>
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
								<label htmlFor={periodId} className="sr-only">
									Date period
								</label>
								<select
									id={periodId}
									value={period}
									onChange={(event) =>
										setPeriod(event.target.value as (typeof PERIOD_OPTIONS)[number])
									}
									className="font-primary min-h-10 w-full bg-transparent text-xs font-semibold text-[var(--text)] outline-none"
								>
									{PERIOD_OPTIONS.map((item) => (
										<option key={item} value={item}>
											{item}
										</option>
									))}
								</select>
							</div>
						</div>

						<div className="mt-3 flex flex-wrap gap-1.5">
							<button
								type="button"
								aria-pressed={selectedCategory === "all"}
								onClick={() => setSelectedCategory("all")}
								className={`ss-pressable ss-focus font-primary min-h-9 rounded-full border px-3 text-xs font-semibold ${
									selectedCategory === "all"
										? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
										: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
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

					<EmptyState
						icon={faReceipt}
						title="No expenses yet."
						description={`No expenses recorded for "${period}".`}
						action={
							<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
								Add your first expense
							</PrimaryButton>
						}
					/>
				</div>
			)}
		</MobileAppShell>
	);
}

const COMMITMENT_TEMPLATES = [
	{ label: "Rent", icon: faHouse },
	{ label: "Bills", icon: faBolt },
	{ label: "Recharge", icon: faPhone },
	{ label: "Other", icon: faTag },
] as const;

export function MobileBudgetView() {
	const [sheetOpen, setSheetOpen] = useState(false);
	const [budgetDraft, setBudgetDraft] = useState("");
	const [commitmentDraft, setCommitmentDraft] = useState("");

	return (
		<MobileAppShell>
			<div className="flex flex-col gap-4">
				<div className="ss-divider-bottom pb-3">
					<SectionHeader
						title="Budget"
						action={
							<PrimaryButton size="sm" onClick={() => setSheetOpen(true)}>
								Set budget
							</PrimaryButton>
						}
					/>
				</div>

				<FinancialSummaryCard
					title="Monthly budget"
					emptyLabel="No budget set"
					supportingText="Set a monthly cap once Phase 2 storage connects."
					action={
						<PrimaryButton size="sm" onClick={() => setSheetOpen(true)}>
							Set budget
						</PrimaryButton>
					}
				/>

				<div className="grid grid-cols-2 gap-3">
					<SummaryMetric label="Safe to spend" emptyLabel="Not set" icon={faWallet} />
					<SummaryMetric label="Daily allowance" emptyLabel="Not set" icon={faCalendar} />
				</div>

				<BudgetProgress label="Spending progress" percent={null} />

				<section className="ss-divider-top pt-4">
					<SectionHeader title="Reserved commitments" action={<StatusPill>Templates</StatusPill>} />
					<div className="mt-3 flex flex-col gap-2">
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

			<BottomSheet
				open={sheetOpen}
				onClose={() => setSheetOpen(false)}
				title="Set monthly budget"
				description="Phase 1 budget layout. Saving connects in Phase 2."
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
						label="Commitment note"
						placeholder="Rent, mess, recharge"
						value={commitmentDraft}
						onChange={(event) => setCommitmentDraft(event.target.value)}
					/>
					<div className="ss-divider-top flex items-center justify-between gap-2 pt-3">
						<SecondaryButton size="sm" onClick={() => setSheetOpen(false)}>
							Close
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled>
							Save (Phase 2)
						</PrimaryButton>
					</div>
				</form>
			</BottomSheet>
		</MobileAppShell>
	);
}

const PHONE_SUGGESTIONS = [
	"Where did I spend most?",
	"What can I spend today?",
	"How is my budget?",
] as const;

export function MobileInsightsView() {
	const [question, setQuestion] = useState("");

	return (
		<MobileAppShell>
			<div className="flex flex-col gap-4">
				<div className="ss-divider-bottom pb-3">
					<SectionHeader title="Insights" />
				</div>

				<div className="grid grid-cols-2 gap-3">
					<SummaryMetric label="Summary" emptyLabel="No data" icon={faChartSimple} />
					<SummaryMetric label="Period diff" emptyLabel="No data" icon={faCalendar} />
				</div>

				<CategoryChartContainer title="Category breakdown" hasData={false} />

				<InsightCard
					title="AI observations"
					description="Verified spending observations connect in Phase 3."
				/>

				<section className="ss-surface rounded-3xl p-4">
					<div className="mb-3 flex items-center justify-between gap-2">
						<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
							Ask SmartSpend
						</h2>
						<StatusPill tone="warning">Phase 3</StatusPill>
					</div>
					<div className="mb-3 flex flex-wrap gap-1.5">
						{PHONE_SUGGESTIONS.map((chip) => (
							<SuggestionChip
								key={chip}
								label={chip}
								selected={question === chip}
								onSelect={setQuestion}
							/>
						))}
					</div>
					<AssistantInput value={question} onChange={setQuestion} disabled />
					<div className="mt-3">
						<EmptyState
							icon={faWandMagicSparkles}
							title="Assistant awaits Phase 3"
							description="No simulated AI replies are shown in Phase 1."
						/>
					</div>
				</section>
			</div>
		</MobileAppShell>
	);
}

export function MobileSettingsView() {
	return (
		<MobileAppShell>
			<div className="flex flex-col gap-4">
				<div className="ss-divider-bottom pb-3">
					<SectionHeader title="Settings" />
				</div>

				<section className="ss-surface rounded-3xl p-4">
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-2.5">
							<FontAwesomeIcon icon={faUser} className="text-xs text-[var(--text-muted)]" />
							<div>
								<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Account
								</p>
								<p className="text-[11px] text-[var(--text-muted)]">Awaiting Phase 2 auth</p>
							</div>
						</div>
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-[11px] font-semibold text-[var(--text)]"
						>
							Sign In
						</Link>
					</div>
				</section>

				<section className="ss-surface rounded-3xl p-4">
					<div className="mb-3 flex items-center justify-between">
						<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">
							Appearance
						</p>
						<StatusPill tone="positive">Active</StatusPill>
					</div>
					<ThemeToggle variant="segmented" />
				</section>

				<section className="ss-surface rounded-3xl p-4">
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-2.5">
							<FontAwesomeIcon icon={faSliders} className="text-xs text-[var(--text-muted)]" />
							<p className="font-primary text-xs font-bold uppercase text-[var(--text)]">
								Budget preferences
							</p>
						</div>
						<StatusPill>Phase 2</StatusPill>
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
								No data is stored remotely during Phase 1.
							</p>
						</div>
					</div>
				</section>

				<SecondaryButton fullWidth disabled>
					<FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
					<span>Sign out (Awaiting Phase 2)</span>
				</SecondaryButton>
			</div>
		</MobileAppShell>
	);
}
