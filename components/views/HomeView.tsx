"use client";

import { faArrowRight, faMicrophone, faPlus, faReceipt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useState } from "react";
import { BudgetProgress, FinancialSummaryCard } from "@/components/financial/FinancialDisplay";
import { AppShell } from "@/components/layout/AppShell";
import { IconButton, PrimaryButton } from "@/components/ui/Buttons";
import { EmptyState, SectionHeader, StatusPill } from "@/components/ui/States";

export function HomeView() {
	const [quickText, setQuickText] = useState("");
	const [voiceNoticeOpen, setVoiceNoticeOpen] = useState(false);

	return (
		<AppShell>
			{({ openQuickExpense }) => (
				<div className="flex flex-col gap-6">
					<div className="grid gap-5 lg:grid-cols-12 lg:items-start">
						{/* Primary Quick Entry column (Sketch 3 & 4 priority) */}
						<section className="ss-surface rounded-3xl p-5 sm:p-6 lg:col-span-7">
							<SectionHeader
								title="Quick expense"
								subtitle="Type an expense or prepare manual details."
								action={<StatusPill>Phase 1 UI</StatusPill>}
							/>

							<form
								onSubmit={(event) => {
									event.preventDefault();
									openQuickExpense(quickText.trim());
								}}
								className="mt-4 flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1.5 pl-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]"
							>
								<label htmlFor="home-quick-text-input" className="sr-only">
									Text to add expense
								</label>
								<input
									id="home-quick-text-input"
									type="text"
									value={quickText}
									onChange={(event) => setQuickText(event.target.value)}
									placeholder="₹80 auto fare"
									className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
								/>
								<IconButton
									type="submit"
									icon={faArrowRight}
									label="Open expense entry sheet"
									variant="accent"
									size="sm"
								/>
							</form>

							{/* Prominent Microphone entry (Sketch 3 & 4) — never requests mic permission */}
							<div className="ss-divider-top mt-5 flex flex-col items-center pt-5 text-center">
								<p className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
									Voice to add
								</p>
								<button
									type="button"
									aria-disabled="true"
									onClick={() => setVoiceNoticeOpen((prev) => !prev)}
									aria-label="Voice expense entry (Unavailable until Phase 3)"
									className="ss-pressable ss-focus mt-3 inline-flex h-20 w-20 items-center justify-center rounded-full border border-dashed border-[var(--border-dashed)] bg-[var(--surface-2)] text-2xl text-[var(--text-muted)] hover:text-[var(--text)]"
								>
									<FontAwesomeIcon icon={faMicrophone} />
								</button>
								<p className="mt-2.5 text-xs text-[var(--text-muted)]">
									{voiceNoticeOpen
										? "Voice transcription is not connected in Phase 1. Microphone access awaits Phase 3."
										: "English and Hinglish voice entry connects in Phase 3."}
								</p>
							</div>
						</section>

						{/* Safe-to-spend & Budget Overview */}
						<div className="flex flex-col gap-4 lg:col-span-5">
							<FinancialSummaryCard
								title="Safe to spend"
								emptyLabel="Set your budget"
								supportingText="No monthly budget is connected yet."
								action={
									<Link
										href="/budget"
										className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
									>
										Set budget
									</Link>
								}
							/>

							<BudgetProgress
								label="Budget overview"
								percent={null}
								emptyText="Budget progress activates after Phase 2 persistence."
							/>
						</div>
					</div>

					{/* Recent expenses empty state */}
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
								description="Real expenses will appear here once Phase 2 storage is connected."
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
		</AppShell>
	);
}
