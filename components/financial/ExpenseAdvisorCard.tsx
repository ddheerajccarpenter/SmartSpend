"use client";

import { faChartLine, faLightbulb, faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useMemo, useState } from "react";
import { GlassCard } from "@/components/liquid-glass";
import { SecondaryButton } from "@/components/ui/Buttons";
import { StatusPill } from "@/components/ui/States";
import { computeExpenseAdvisorReport } from "@/lib/finance/advisor";
import { useFinance } from "@/lib/finance/client-context";
import { formatPaise } from "@/lib/finance/money";
import type { RecurringRule, SavingsGoal } from "@/lib/finance/planning-types";

export function ExpenseAdvisorCard({
	onAskPrompt,
	asking = false,
}: {
	onAskPrompt?: (prompt: string) => void;
	asking?: boolean;
}) {
	const { summary } = useFinance();
	const [recurring, setRecurring] = useState<RecurringRule[]>([]);
	const [goals, setGoals] = useState<SavingsGoal[]>([]);

	useEffect(() => {
		let cancelled = false;
		fetch("/api/preferences", { cache: "no-store" })
			.then((res) =>
				res.ok
					? (res.json() as Promise<{ recurring?: RecurringRule[]; goals?: SavingsGoal[] }>)
					: null,
			)
			.then((data) => {
				if (cancelled || !data) return;
				if (Array.isArray(data.recurring)) setRecurring(data.recurring);
				if (Array.isArray(data.goals)) setGoals(data.goals);
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, []);

	const currency = summary?.profile.currency ?? "INR";

	const report = useMemo(() => {
		if (!summary) return null;
		return computeExpenseAdvisorReport(
			{
				currency,
				todayDate: summary.todayDate,
				periodMonth: summary.periodMonth,
				budgetMinor: summary.budget ? Number(summary.budget.amount_minor) : null,
				safeToSpend: summary.safeToSpend,
				dailyAllowance: summary.dailyAllowance,
				monthlyExpenseTotalMinor: summary.monthlyExpenseTotalMinor,
				previousMonthExpenseTotalMinor: summary.previousMonthExpenseTotalMinor,
				weeklyExpenseTotalMinor: summary.weeklyExpenseTotalMinor,
				unpaidCommitmentTotalMinor: summary.unpaidCommitmentTotalMinor,
				categoryItems: summary.categoryBreakdown.items,
				monthExpenses: summary.monthExpenses,
			},
			recurring,
			goals,
		);
	}, [summary, currency, recurring, goals]);

	if (!summary || !report) return null;

	const paceTone =
		report.paceStatus === "on-track"
			? "positive"
			: report.paceStatus === "over-budget" || report.paceStatus === "over-pace"
				? "danger"
				: report.paceStatus === "caution"
					? "warning"
					: "neutral";

	return (
		<GlassCard className="rounded-[28px] p-4 sm:p-5" aria-label="AI Financial Advisor">
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
				<div className="flex items-center gap-2">
					<FontAwesomeIcon
						icon={faChartLine}
						className="text-xs text-[var(--text-muted)]"
						aria-hidden="true"
					/>
					<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
						AI Finance Advisor
					</h2>
				</div>
				<StatusPill tone={paceTone}>{report.paceLabel}</StatusPill>
			</div>

			<div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
				<GlassCard tint={0.72} blur={3} className="rounded-2xl px-3 py-2.5">
					<span className="text-[11px] uppercase text-[var(--text-muted)]">Daily burn</span>
					<p className="tabular-nums font-display mt-0.5 text-base font-bold text-[var(--text)]">
						{formatPaise(report.actualDailyBurnMinor, currency)}
					</p>
				</GlassCard>
				<GlassCard tint={0.72} blur={3} className="rounded-2xl px-3 py-2.5">
					<span className="text-[11px] uppercase text-[var(--text-muted)]">Projected month</span>
					<p className="tabular-nums font-display mt-0.5 text-base font-bold text-[var(--text)]">
						{formatPaise(report.projectedMonthSpendMinor, currency)}
					</p>
				</GlassCard>
				<GlassCard
					tint={0.72}
					blur={3}
					className="col-span-2 rounded-2xl px-3 py-2.5 sm:col-span-1"
				>
					<span className="text-[11px] uppercase text-[var(--text-muted)]">
						{report.topCategory ? `${report.topCategory.category} 15% save` : "Days remaining"}
					</span>
					<p className="tabular-nums font-display mt-0.5 text-base font-bold text-[var(--text)]">
						{report.topCategory
							? formatPaise(report.topCategoryTrimSavingsMinor, currency)
							: `${report.remainingDays}d`}
					</p>
				</GlassCard>
			</div>

			{report.recommendations.length > 0 ? (
				<ul className="mt-3 flex flex-col gap-2.5">
					{report.recommendations.map((rec) => (
						<li key={rec.id}>
							<GlassCard tint={0.78} blur={3} className="flex flex-col gap-2 rounded-2xl p-3">
								<div className="flex items-start justify-between gap-2">
									<div className="flex items-start gap-2">
										<FontAwesomeIcon
											icon={faLightbulb}
											className="mt-0.5 text-xs text-[var(--text-muted)]"
											aria-hidden="true"
										/>
										<div>
											<p className="font-primary text-xs font-semibold text-[var(--text)]">
												{rec.title}
											</p>
											<p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
												{rec.detail}
											</p>
										</div>
									</div>
								</div>
								{onAskPrompt ? (
									<div className="flex justify-end">
										<SecondaryButton
											size="sm"
											disabled={asking}
											onClick={() => onAskPrompt(rec.actionPrompt)}
										>
											<FontAwesomeIcon icon={faWandMagicSparkles} className="text-[11px]" />
											<span>Ask advisor</span>
										</SecondaryButton>
									</div>
								) : null}
							</GlassCard>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-3 text-xs text-[var(--text-muted)]">
					Log expenses this month to unlock personalized burn-rate projections and savings advice.
				</p>
			)}
		</GlassCard>
	);
}
