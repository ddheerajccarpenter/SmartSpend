"use client";

import {
	faBolt,
	faCalendar,
	faHouse,
	faPhone,
	faTag,
	faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import {
	BudgetProgress,
	CommitmentRow,
	FinancialSummaryCard,
	SummaryMetric,
} from "@/components/financial/FinancialDisplay";
import { AppShell } from "@/components/layout/AppShell";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, TextField } from "@/components/ui/Inputs";
import { Modal } from "@/components/ui/Modal";
import { EmptyState, SectionHeader, StatusPill } from "@/components/ui/States";

const COMMITMENT_TEMPLATES = [
	{ label: "Rent", icon: faHouse },
	{ label: "Bills", icon: faBolt },
	{ label: "Recharge", icon: faPhone },
	{ label: "Other", icon: faTag },
] as const;

export function BudgetView() {
	const [budgetModalOpen, setBudgetModalOpen] = useState(false);
	const [budgetDraft, setBudgetDraft] = useState("");
	const [commitmentDraft, setCommitmentDraft] = useState("");

	return (
		<AppShell>
			<div className="flex flex-col gap-6">
				<div className="ss-divider-bottom pb-4">
					<SectionHeader
						title="Budget"
						subtitle="Monthly limit, reserved commitments, and daily allowance."
						action={
							<PrimaryButton size="sm" onClick={() => setBudgetModalOpen(true)}>
								Set budget
							</PrimaryButton>
						}
					/>
				</div>

				<FinancialSummaryCard
					title="Monthly budget"
					emptyLabel="No budget set"
					supportingText="Set your monthly cap and reserved commitments once Phase 2 storage is active."
					action={
						<PrimaryButton size="sm" onClick={() => setBudgetModalOpen(true)}>
							Set budget
						</PrimaryButton>
					}
				/>

				<div className="grid gap-4 sm:grid-cols-2">
					<SummaryMetric label="Safe-to-spend amount" emptyLabel="Not set" icon={faWallet} />
					<SummaryMetric label="Daily allowance" emptyLabel="Not set" icon={faCalendar} />
				</div>

				<BudgetProgress label="Spending progress" percent={null} />

				<section className="ss-divider-top pt-6">
					<SectionHeader
						title="Reserved commitments"
						subtitle="Template categories for fixed monthly obligations (no saved records)."
						action={<StatusPill>Structure preview</StatusPill>}
					/>
					<div className="mt-4 grid gap-2.5 sm:grid-cols-2">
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
					<div className="mt-4">
						<EmptyState
							icon={faWallet}
							title="No active commitments saved"
							description="Add real monthly commitments in Phase 2 to subtract them from your Safe-to-Spend total."
						/>
					</div>
				</section>
			</div>

			<Modal
				open={budgetModalOpen}
				onClose={() => setBudgetModalOpen(false)}
				title="Set monthly budget"
				description="Phase 1 budget dialog layout. Persistence connects to Supabase in Phase 2."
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
					<div className="ss-divider-top flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
						<StatusPill tone="warning">Awaiting Phase 2 Data Layer</StatusPill>
						<div className="flex justify-end gap-2">
							<SecondaryButton size="sm" onClick={() => setBudgetModalOpen(false)}>
								Close
							</SecondaryButton>
							<PrimaryButton type="submit" size="sm" disabled>
								Save budget
							</PrimaryButton>
						</div>
					</div>
				</form>
			</Modal>
		</AppShell>
	);
}
