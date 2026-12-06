"use client";

import { faCalendar, faChartSimple, faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { AssistantInput, InsightCard, SuggestionChip } from "@/components/ai/AssistantPresentation";
import { CategoryChartContainer, SummaryMetric } from "@/components/financial/FinancialDisplay";
import { AppShell } from "@/components/layout/AppShell";
import { EmptyState, SectionHeader, StatusPill } from "@/components/ui/States";

const SUGGESTED_QUESTIONS = [
	"Where did I spend most?",
	"What can I spend today?",
	"How is my budget?",
] as const;

export function InsightsView() {
	const [question, setQuestion] = useState("");

	return (
		<AppShell>
			<div className="flex flex-col gap-6">
				<div className="ss-divider-bottom pb-4">
					<SectionHeader
						title="Insights"
						subtitle="Spending breakdown, period comparison, and scoped SmartSpend guidance."
					/>
				</div>

				{/* Spending summary & period comparison */}
				<div className="grid gap-4 sm:grid-cols-2">
					<SummaryMetric label="Spending summary" emptyLabel="No data yet" icon={faChartSimple} />
					<SummaryMetric label="Period comparison" emptyLabel="No data yet" icon={faCalendar} />
				</div>

				{/* Category breakdown chart container (honest empty state) */}
				<CategoryChartContainer
					title="Category breakdown"
					subtitle="Weekly and monthly charts activate once real expenses exist."
					hasData={false}
				/>

				{/* AI observations */}
				<section className="flex flex-col gap-3">
					<SectionHeader title="AI observations" />
					<InsightCard
						title="Grounded spending summary"
						description="Observations are generated strictly from verified spending totals once Gemini integration is enabled in Phase 3."
						statusLabel="Awaiting Phase 3"
					/>
				</section>

				{/* Ask SmartSpend interface (UI only, zero Gemini calls) */}
				<section className="ss-surface rounded-3xl p-5 sm:p-6">
					<div className="ss-divider-bottom mb-4 flex flex-wrap items-center justify-between gap-2 pb-3">
						<div>
							<h2 className="font-primary text-sm font-bold uppercase tracking-wide text-[var(--text)]">
								Ask SmartSpend
							</h2>
							<p className="mt-0.5 text-xs text-[var(--text-muted)]">
								Scoped to your SmartSpend expenses, budgets, and insights.
							</p>
						</div>
						<StatusPill tone="warning">Phase 3 Integration</StatusPill>
					</div>

					<div className="mb-4 flex flex-wrap gap-2">
						{SUGGESTED_QUESTIONS.map((chip) => (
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
							description="No simulated replies are shown in Phase 1. Server-side Gemini queries connect in Phase 3."
						/>
					</div>
				</section>
			</div>
		</AppShell>
	);
}
