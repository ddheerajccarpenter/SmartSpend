"use client";

import {
	faBell,
	faChevronDown,
	faChevronUp,
	faFilter,
	faPiggyBank,
	faPlus,
	faRepeat,
	faTrash,
	faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useMemo, useState } from "react";
import { GlassCard, GlassTabs } from "@/components/liquid-glass";
import { Switch } from "@/components/liquid-glass/controls/Switch";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { GlassSelect } from "@/components/liquid-glass/glass-select";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, DateInput, TextField } from "@/components/ui/Inputs";
import { ErrorState, StatusPill } from "@/components/ui/States";
import { pushToast } from "@/components/ui/Toast";
import {
	EXPENSE_CATEGORIES,
	getCategoryIcon,
	type ExpenseCategory,
} from "@/lib/finance/categories";
import { useFinance } from "@/lib/finance/client-context";
import { isValidIsoDate } from "@/lib/finance/dates";
import { formatPaise, parseRupeesToPaise } from "@/lib/finance/money";
import type { BudgetPeriodMode } from "@/lib/finance/preferences";
import {
	estimateRecurringMonthlyMinor,
	type CategoryRule,
	type RecurringRule,
	type SavingsGoal,
	type WalletLedgerState,
} from "@/lib/finance/planning-types";

type PlanningTab = "periods" | "recurring" | "goals" | "rules" | "wallets";

export function BudgetThresholdBanner() {
	const { summary, preferences } = useFinance();
	if (!summary?.budget || summary.budget.amount_minor <= 0) return null;

	const budgetMinor = Number(summary.budget.amount_minor);
	const committedMinor = summary.monthlyExpenseTotalMinor + summary.unpaidCommitmentTotalMinor;
	const pct = Math.round((committedMinor * 100) / budgetMinor);

	const thresholds = [...preferences.budgetAlertThresholds].sort((a, b) => b - a);
	const triggered = thresholds.find((t) => pct >= t);
	if (!triggered) return null;

	const tone = triggered >= 100 ? "danger" : triggered >= 75 ? "warning" : "neutral";
	const bgClass =
		tone === "danger"
			? "border-[var(--danger)]/45 bg-[var(--danger-soft)] text-[var(--danger)]"
			: tone === "warning"
				? "border-[var(--warning)]/45 bg-[var(--warning-soft)] text-[var(--warning)]"
				: "border-[var(--border)] bg-[var(--surface-2)]/80 text-[var(--text)]";

	return (
		<div
			role="status"
			className={`ss-row-enter flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs backdrop-blur-md ${bgClass}`}
		>
			<div className="flex items-center gap-2">
				<FontAwesomeIcon icon={faBell} className="shrink-0" />
				<span className="font-medium">
					Budget alert ({triggered}% threshold): {pct}% of monthly budget used or reserved.
				</span>
			</div>
			<span className="tabular-nums font-primary shrink-0 font-bold">{pct}%</span>
		</div>
	);
}

export function BudgetPlanningWorkspace({ compact = false }: { compact?: boolean }) {
	const { summary, preferences, updatePreferences, refresh } = useFinance();
	const currency = summary?.profile.currency ?? "INR";
	const todayDate = summary?.todayDate ?? "2026-12-06";

	const [expanded, setExpanded] = useState(!compact);
	const [activeTab, setActiveTab] = useState<PlanningTab>("periods");

	const [recurring, setRecurring] = useState<RecurringRule[]>([]);
	const [goals, setGoals] = useState<SavingsGoal[]>([]);
	const [rules, setRules] = useState<CategoryRule[]>([]);
	const [wallets, setWallets] = useState<WalletLedgerState>({ accounts: [], transfers: [] });
	const [busy, setBusy] = useState(false);
	const [errMsg, setErrMsg] = useState<string | null>(null);
	const [okMsg, setOkMsg] = useState<string | null>(null);

	// Period / category budget drafts
	const [weeklyDraft, setWeeklyDraft] = useState("");
	const [customMinorDraft, setCustomMinorDraft] = useState("");
	const [customStart, setCustomStart] = useState(todayDate);
	const [customEnd, setCustomEnd] = useState(todayDate);
	const [catTargetCat, setCatTargetCat] = useState<ExpenseCategory>("Food");
	const [catTargetDraft, setCatTargetDraft] = useState("");

	// Recurring draft
	const [rName, setRName] = useState("");
	const [rAmount, setRAmount] = useState("");
	const [rCat, setRCat] = useState<ExpenseCategory>("Bills");
	const [rFreq, setRFreq] = useState<"daily" | "weekly" | "monthly" | "yearly">("monthly");
	const [rStart, setRStart] = useState(todayDate);

	// Goal draft
	const [gName, setGName] = useState("");
	const [gTarget, setGTarget] = useState("");
	const [gDate, setGDate] = useState("");

	// Rule draft
	const [ruleKeyword, setRuleKeyword] = useState("");
	const [ruleCat, setRuleCat] = useState<ExpenseCategory>("Transport");

	// Wallet draft
	const [wName, setWName] = useState("");
	const [wKind, setWKind] = useState<"cash" | "upi" | "bank" | "card">("upi");
	const [wBal, setWBal] = useState("");
	const [txFrom, setTxFrom] = useState("");
	const [txTo, setTxTo] = useState("");
	const [txAmount, setTxAmount] = useState("");

	const loadPlanning = useCallback(async () => {
		try {
			const res = await fetch("/api/planning", { method: "GET", cache: "no-store" });
			if (!res.ok) return;
			const data = (await res.json()) as {
				recurring?: RecurringRule[];
				goals?: SavingsGoal[];
				categoryRules?: CategoryRule[];
				wallets?: WalletLedgerState;
			};
			if (data.recurring) setRecurring(data.recurring);
			if (data.goals) setGoals(data.goals);
			if (data.categoryRules) setRules(data.categoryRules);
			if (data.wallets) setWallets(data.wallets);
		} catch {
			// Ignore transient fetch error cleanly.
		}
	}, []);

	useEffect(() => {
		void loadPlanning();
	}, [loadPlanning]);

	useEffect(() => {
		if (preferences.weeklyBudgetMinor !== null && !weeklyDraft) {
			setWeeklyDraft(String(preferences.weeklyBudgetMinor / 100));
		}
		if (preferences.customBudgetMinor !== null && !customMinorDraft) {
			setCustomMinorDraft(String(preferences.customBudgetMinor / 100));
		}
		if (preferences.customBudgetStart) setCustomStart(preferences.customBudgetStart);
		if (preferences.customBudgetEnd) setCustomEnd(preferences.customBudgetEnd);
	}, [
		preferences.weeklyBudgetMinor,
		preferences.customBudgetMinor,
		preferences.customBudgetStart,
		preferences.customBudgetEnd,
		weeklyDraft,
		customMinorDraft,
	]);

	const customRangeSpendMinor = useMemo(() => {
		if (!summary || !preferences.customBudgetStart || !preferences.customBudgetEnd) return 0;
		return summary.monthExpenses
			.filter(
				(e) =>
					e.expense_date >= preferences.customBudgetStart! &&
					e.expense_date <= preferences.customBudgetEnd!,
			)
			.reduce((s, e) => s + Number(e.amount_minor), 0);
	}, [summary, preferences.customBudgetStart, preferences.customBudgetEnd]);

	const categoryTotalsMap = useMemo(() => {
		const map = new Map<string, number>();
		for (const item of summary?.categoryBreakdown.items ?? []) {
			map.set(item.category, item.amountMinor);
		}
		return map;
	}, [summary?.categoryBreakdown.items]);

	const monthlySubEstMinor = useMemo(() => estimateRecurringMonthlyMinor(recurring), [recurring]);

	async function postPlanning(body: unknown, successText: string) {
		setErrMsg(null);
		setOkMsg(null);
		setBusy(true);
		try {
			const res = await fetch("/api/planning", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(body),
			});
			const payload = (await res.json().catch(() => ({}))) as {
				error?: string;
				recurring?: RecurringRule[];
				goals?: SavingsGoal[];
				categoryRules?: CategoryRule[];
				wallets?: WalletLedgerState;
			};
			if (!res.ok) throw new Error(payload.error || "Action failed.");
			if (payload.recurring) setRecurring(payload.recurring);
			if (payload.goals) setGoals(payload.goals);
			if (payload.categoryRules) setRules(payload.categoryRules);
			if (payload.wallets) setWallets(payload.wallets);
			setOkMsg(successText);
			pushToast({ title: successText, tone: "success" });
		} catch (err) {
			setErrMsg(err instanceof Error ? err.message : "Action failed.");
		} finally {
			setBusy(false);
		}
	}

	async function deletePlanning(kind: "recurring" | "goal" | "rule" | "wallet", id: string) {
		setErrMsg(null);
		setBusy(true);
		try {
			const res = await fetch("/api/planning", {
				method: "DELETE",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ kind, id }),
			});
			const payload = (await res.json().catch(() => ({}))) as {
				error?: string;
				recurring?: RecurringRule[];
				goals?: SavingsGoal[];
				categoryRules?: CategoryRule[];
				wallets?: WalletLedgerState;
			};
			if (!res.ok) throw new Error(payload.error || "Unable to remove item.");
			if (payload.recurring) setRecurring(payload.recurring);
			if (payload.goals) setGoals(payload.goals);
			if (payload.categoryRules) setRules(payload.categoryRules);
			if (payload.wallets) setWallets(payload.wallets);
			pushToast({ title: "Removed successfully", tone: "info" });
		} catch (err) {
			setErrMsg(err instanceof Error ? err.message : "Unable to remove item.");
		} finally {
			setBusy(false);
		}
	}

	const categorySelectOptions = useMemo(
		() => EXPENSE_CATEGORIES.map((c) => ({ value: c.id, label: c.label })),
		[],
	);

	return (
		<GlassCard className="w-full min-w-0 rounded-[28px] p-4 sm:p-5">
			<button
				type="button"
				onClick={() => setExpanded((v) => !v)}
				aria-expanded={expanded}
				className="ss-focus flex w-full cursor-pointer items-center justify-between gap-2 text-left"
			>
				<div className="min-w-0">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
						Planning & Automation
					</h2>
					<p className="mt-0.5 text-xs text-[var(--text-muted)]">
						Period & category limits, recurring bills, goals, rules, and wallets
					</p>
				</div>
				<span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)]/80 text-xs text-[var(--text-muted)]">
					<FontAwesomeIcon icon={expanded ? faChevronUp : faChevronDown} />
				</span>
			</button>

			{expanded ? (
				<div className="mt-4 flex flex-col gap-4 border-t border-[var(--border)] pt-4">
					<div className="overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
						<GlassTabs
							aria-label="Planning sections"
							value={activeTab}
							onValueChange={(next) => {
								setActiveTab(next);
								setErrMsg(null);
								setOkMsg(null);
							}}
							size="md"
							highlightClassName="bg-white shadow-sm dark:bg-neutral-700"
							options={[
								{
									value: "periods",
									label: "Limits",
									icon: <FontAwesomeIcon icon={faWallet} className="text-[11px]" />,
								},
								{
									value: "recurring",
									label: "Recurring",
									icon: <FontAwesomeIcon icon={faRepeat} className="text-[11px]" />,
								},
								{
									value: "goals",
									label: "Goals",
									icon: <FontAwesomeIcon icon={faPiggyBank} className="text-[11px]" />,
								},
								{
									value: "rules",
									label: "Rules",
									icon: <FontAwesomeIcon icon={faFilter} className="text-[11px]" />,
								},
								{
									value: "wallets",
									label: "Wallets",
									icon: <FontAwesomeIcon icon={faWallet} className="text-[11px]" />,
								},
							]}
						/>
					</div>

					{errMsg ? <ErrorState title="Planning action failed" description={errMsg} /> : null}
					{okMsg ? <p className="text-xs text-[var(--positive)]">{okMsg}</p> : null}

					{activeTab === "periods" ? (
						<div className="flex flex-col gap-4">
							<GlassCard
								tint={0.72}
								blur={3}
								className="flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-xs"
							>
								<div>
									<p className="font-primary font-semibold text-[var(--text)]">
										Active view: {preferences.budgetPeriodMode}
									</p>
									<p className="text-[11px] text-[var(--text-muted)]">
										Rollover mode:{" "}
										{preferences.budgetRolloverEnabled ? "Enabled" : "Reset each cycle"}
									</p>
								</div>
								<div className="flex flex-wrap items-center gap-3">
									<GlassTabs
										aria-label="Budget period mode"
										value={preferences.budgetPeriodMode}
										onValueChange={(mode) =>
											void updatePreferences({ budgetPeriodMode: mode as BudgetPeriodMode })
										}
										size="sm"
										highlightClassName="bg-white shadow-sm dark:bg-neutral-700"
										options={[
											{ value: "monthly", label: "Monthly" },
											{ value: "weekly", label: "Weekly" },
											{ value: "custom", label: "Custom" },
										]}
									/>
									<Switch
										size="sm"
										label="Rollover"
										checked={preferences.budgetRolloverEnabled}
										onChange={(next) => void updatePreferences({ budgetRolloverEnabled: next })}
									/>
								</div>
							</GlassCard>

							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
									<form
										onSubmit={(e) => {
											e.preventDefault();
											const minor = parseRupeesToPaise(weeklyDraft, { allowZero: true });
											if (minor === null) {
												setErrMsg("Enter a valid weekly cap.");
												return;
											}
											void updatePreferences({ weeklyBudgetMinor: minor }).then(() =>
												setOkMsg("Weekly cap saved."),
											);
										}}
										className="flex flex-col gap-2.5"
									>
										<div className="flex items-center justify-between text-xs">
											<span className="font-primary font-semibold uppercase text-[var(--text)]">
												Weekly budget
											</span>
											<span className="tabular-nums text-[var(--text-muted)]">
												Spent {formatPaise(summary?.weeklyExpenseTotalMinor ?? 0, currency)}
											</span>
										</div>
										<AmountField
											label="Weekly target"
											value={weeklyDraft}
											onChange={(e) => setWeeklyDraft(e.target.value)}
											placeholder="2500"
										/>
										<PrimaryButton type="submit" size="sm">
											Save weekly cap
										</PrimaryButton>
									</form>
								</GlassCard>

								<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
									<form
										onSubmit={(e) => {
											e.preventDefault();
											const minor = parseRupeesToPaise(customMinorDraft, { allowZero: true });
											if (
												minor === null ||
												!isValidIsoDate(customStart) ||
												!isValidIsoDate(customEnd) ||
												customEnd < customStart
											) {
												setErrMsg("Check custom budget amount and dates.");
												return;
											}
											void updatePreferences({
												customBudgetMinor: minor,
												customBudgetStart: customStart,
												customBudgetEnd: customEnd,
											}).then(() => setOkMsg("Custom period budget saved."));
										}}
										className="flex flex-col gap-2.5"
									>
										<div className="flex items-center justify-between text-xs">
											<span className="font-primary font-semibold uppercase text-[var(--text)]">
												Custom period
											</span>
											<span className="tabular-nums text-[var(--text-muted)]">
												Spent {formatPaise(customRangeSpendMinor, currency)}
											</span>
										</div>
										<div className="grid grid-cols-2 gap-2">
											<DateInput
												label="Start"
												value={customStart}
												onChange={(e) => setCustomStart(e.target.value)}
											/>
											<DateInput
												label="End"
												value={customEnd}
												onChange={(e) => setCustomEnd(e.target.value)}
											/>
										</div>
										<AmountField
											label="Custom cap"
											value={customMinorDraft}
											onChange={(e) => setCustomMinorDraft(e.target.value)}
											placeholder="5000"
										/>
										<PrimaryButton type="submit" size="sm">
											Save custom period
										</PrimaryButton>
									</form>
								</GlassCard>
							</div>

							<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
								<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
									Category budgets (monthly)
								</p>
								<form
									onSubmit={(e) => {
										e.preventDefault();
										const minor = parseRupeesToPaise(catTargetDraft, { allowZero: true });
										if (minor === null) {
											setErrMsg("Enter a valid category cap.");
											return;
										}
										const nextMap = { ...preferences.categoryBudgetsMinor, [catTargetCat]: minor };
										if (minor === 0) delete nextMap[catTargetCat];
										void updatePreferences({ categoryBudgetsMinor: nextMap }).then(() => {
											setCatTargetDraft("");
											setOkMsg(`Updated ${catTargetCat} limit.`);
										});
									}}
									className="mt-2.5 flex flex-wrap items-end gap-2"
								>
									<div className="min-w-36 flex-1">
										<GlassSelect
											label={
												<span className="font-primary text-[11px] font-semibold uppercase text-[var(--text)]">
													Category
												</span>
											}
											value={catTargetCat}
											onValueChange={(val) => {
												if (val) setCatTargetCat(val as ExpenseCategory);
											}}
											options={categorySelectOptions}
											tempo="quick"
											className="w-full"
										/>
									</div>
									<div className="min-w-36 flex-1">
										<AmountField
											label="Cap (0 removes)"
											value={catTargetDraft}
											onChange={(e) => setCatTargetDraft(e.target.value)}
											placeholder="2000"
										/>
									</div>
									<PrimaryButton type="submit" size="sm">
										Set cap
									</PrimaryButton>
								</form>

								{Object.entries(preferences.categoryBudgetsMinor).length > 0 ? (
									<div className="mt-3 flex flex-col gap-2">
										{Object.entries(preferences.categoryBudgetsMinor).map(([cat, cap]) => {
											if (!cap) return null;
											const spent = categoryTotalsMap.get(cat) ?? 0;
											const pct = Math.min(100, Math.round((spent * 100) / cap));
											return (
												<div
													key={cat}
													className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/75 p-2.5 text-xs"
												>
													<div className="flex items-center justify-between gap-2">
														<span className="font-primary flex items-center gap-1.5 font-semibold text-[var(--text)]">
															<FontAwesomeIcon icon={getCategoryIcon(cat as ExpenseCategory)} />
															<span>{cat}</span>
														</span>
														<span className="tabular-nums text-[var(--text-muted)]">
															{formatPaise(spent, currency)} / {formatPaise(cap, currency)}
														</span>
													</div>
													<div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
														<div
															className="ss-bar-grow h-full rounded-full"
															style={{
																width: `${pct}%`,
																backgroundColor:
																	spent > cap
																		? "var(--danger)"
																		: pct >= 80
																			? "var(--warning)"
																			: "var(--accent)",
															}}
														/>
													</div>
												</div>
											);
										})}
									</div>
								) : null}
							</GlassCard>
						</div>
					) : null}

					{activeTab === "recurring" ? (
						<div className="flex flex-col gap-3">
							<GlassCard
								tint={0.72}
								blur={3}
								className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
							>
								<span className="text-[var(--text-muted)]">
									Est. monthly recurring:{" "}
									<strong className="tabular-nums text-[var(--text)]">
										{formatPaise(monthlySubEstMinor, currency)}
									</strong>
								</span>
								<span className="text-[var(--text-muted)]">
									Annual est.:{" "}
									<strong className="tabular-nums text-[var(--text)]">
										{formatPaise(monthlySubEstMinor * 12, currency)}
									</strong>
								</span>
							</GlassCard>

							<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
								<form
									onSubmit={(e) => {
										e.preventDefault();
										const minor = parseRupeesToPaise(rAmount);
										if (!rName.trim() || minor === null || !isValidIsoDate(rStart)) {
											setErrMsg("Enter schedule name, positive amount, and start date.");
											return;
										}
										void postPlanning(
											{
												kind: "recurring",
												name: rName.trim(),
												amountMinor: minor,
												category: rCat,
												frequency: rFreq,
												startDate: rStart,
												isSubscription: true,
												autoRecord: false,
												reminderEnabled: true,
											},
											"Recurring schedule added.",
										).then(() => {
											setRName("");
											setRAmount("");
										});
									}}
									className="grid grid-cols-1 gap-3 sm:grid-cols-2"
								>
									<TextField
										label="Bill or subscription"
										value={rName}
										onChange={(e) => setRName(e.target.value)}
										placeholder="WiFi recharge, Spotify, Mess"
									/>
									<AmountField
										label="Amount"
										value={rAmount}
										onChange={(e) => setRAmount(e.target.value)}
										placeholder="499"
									/>
									<GlassSelect
										label={
											<span className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
												Frequency
											</span>
										}
										value={rFreq}
										onValueChange={(val) => {
											if (val) setRFreq(val as typeof rFreq);
										}}
										options={[
											{ value: "daily", label: "Daily" },
											{ value: "weekly", label: "Weekly" },
											{ value: "monthly", label: "Monthly" },
											{ value: "yearly", label: "Yearly" },
										]}
										tempo="quick"
										className="w-full"
									/>
									<GlassSelect
										label={
											<span className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
												Category
											</span>
										}
										value={rCat}
										onValueChange={(val) => {
											if (val) setRCat(val as ExpenseCategory);
										}}
										options={categorySelectOptions}
										tempo="quick"
										className="w-full"
									/>
									<DateInput
										label="Next due date"
										value={rStart}
										onChange={(e) => setRStart(e.target.value)}
									/>
									<div className="flex items-end sm:col-span-2">
										<PrimaryButton type="submit" size="sm" disabled={busy}>
											<FontAwesomeIcon icon={faPlus} className="text-xs" />
											<span>Add schedule</span>
										</PrimaryButton>
									</div>
								</form>
							</GlassCard>

							{recurring.map((item) => (
								<GlassCard
									key={item.id}
									tint={0.8}
									blur={3}
									className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-xs"
								>
									<div className="min-w-0">
										<div className="flex items-center gap-2">
											<span className="font-primary font-semibold text-[var(--text)]">
												{item.name}
											</span>
											<StatusPill tone={item.status === "active" ? "positive" : "neutral"}>
												{item.status}
											</StatusPill>
										</div>
										<p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
											{formatPaise(item.amountMinor, currency)} · {item.frequency} · Next{" "}
											{item.nextDueDate}
										</p>
									</div>
									<div className="flex flex-wrap items-center gap-1.5">
										{item.status === "active" ? (
											<PrimaryButton
												size="sm"
												disabled={busy}
												onClick={() =>
													void postPlanning(
														{ kind: "record_recurring", id: item.id },
														`Recorded ${item.name} expense.`,
													).then(() => void refresh())
												}
											>
												Record due
											</PrimaryButton>
										) : null}
										<SecondaryButton
											size="sm"
											disabled={busy}
											onClick={() =>
												void fetch("/api/planning", {
													method: "PATCH",
													headers: { "Content-Type": "application/json" },
													body: JSON.stringify({
														kind: "recurring",
														id: item.id,
														status: item.status === "active" ? "paused" : "active",
													}),
												})
													.then((r) => r.json())
													.then((raw) => {
														const d = raw as { recurring?: RecurringRule[] };
														if (d.recurring) setRecurring(d.recurring);
													})
											}
										>
											{item.status === "active" ? "Pause" : "Resume"}
										</SecondaryButton>
										<IconButton
											icon={faTrash}
											label={`Delete ${item.name}`}
											size="sm"
											onClick={() => void deletePlanning("recurring", item.id)}
										/>
									</div>
								</GlassCard>
							))}
						</div>
					) : null}

					{activeTab === "goals" ? (
						<div className="flex flex-col gap-3">
							<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
								<form
									onSubmit={(e) => {
										e.preventDefault();
										const targetMinor = parseRupeesToPaise(gTarget);
										if (!gName.trim() || targetMinor === null) {
											setErrMsg("Enter a goal name and positive target amount.");
											return;
										}
										void postPlanning(
											{
												kind: "goal",
												name: gName.trim(),
												targetMinor,
												targetDate: gDate && isValidIsoDate(gDate) ? gDate : null,
											},
											"Savings goal created.",
										).then(() => {
											setGName("");
											setGTarget("");
											setGDate("");
										});
									}}
									className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
								>
									<TextField
										label="Goal name"
										value={gName}
										onChange={(e) => setGName(e.target.value)}
										placeholder="Laptop fund"
									/>
									<AmountField
										label="Target"
										value={gTarget}
										onChange={(e) => setGTarget(e.target.value)}
										placeholder="25000"
									/>
									<DateInput
										label="Target date (opt)"
										value={gDate}
										onChange={(e) => setGDate(e.target.value)}
									/>
									<div className="sm:col-span-3">
										<PrimaryButton type="submit" size="sm" disabled={busy}>
											Add savings goal
										</PrimaryButton>
									</div>
								</form>
							</GlassCard>

							{goals.map((goal) => {
								const pct = Math.min(
									100,
									Math.round((goal.contributedMinor * 100) / goal.targetMinor),
								);
								return (
									<GlassCard key={goal.id} tint={0.8} blur={3} className="rounded-2xl p-3 text-xs">
										<div className="flex flex-wrap items-center justify-between gap-2">
											<div>
												<p className="font-primary font-semibold text-[var(--text)]">{goal.name}</p>
												<p className="tabular-nums text-[11px] text-[var(--text-muted)]">
													{formatPaise(goal.contributedMinor, currency)} /{" "}
													{formatPaise(goal.targetMinor, currency)} ({pct}%)
												</p>
											</div>
											<div className="flex items-center gap-1.5">
												<SecondaryButton
													size="sm"
													disabled={busy}
													onClick={() =>
														void postPlanning(
															{ kind: "contribute_goal", id: goal.id, amountMinor: 50000 },
															`Added ₹500 to ${goal.name}.`,
														)
													}
												>
													+ ₹500
												</SecondaryButton>
												<IconButton
													icon={faTrash}
													label={`Delete ${goal.name}`}
													size="sm"
													onClick={() => void deletePlanning("goal", goal.id)}
												/>
											</div>
										</div>
										<div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
											<div
												className="ss-bar-grow h-full rounded-full bg-[var(--positive)]"
												style={{ width: `${pct}%` }}
											/>
										</div>
									</GlassCard>
								);
							})}
						</div>
					) : null}

					{activeTab === "rules" ? (
						<div className="flex flex-col gap-3">
							<p className="text-xs text-[var(--text-muted)]">
								Deterministic rules match keywords in natural-language and voice notes before
								calling Gemini.
							</p>
							<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
								<form
									onSubmit={(e) => {
										e.preventDefault();
										if (ruleKeyword.trim().length < 2) {
											setErrMsg("Keyword must be at least 2 characters.");
											return;
										}
										void postPlanning(
											{ kind: "rule", keyword: ruleKeyword.trim(), category: ruleCat },
											`Rule saved: "${ruleKeyword.trim()}" → ${ruleCat}`,
										).then(() => setRuleKeyword(""));
									}}
									className="flex flex-wrap items-end gap-2"
								>
									<div className="min-w-36 flex-1">
										<TextField
											label="Contains keyword"
											value={ruleKeyword}
											onChange={(e) => setRuleKeyword(e.target.value)}
											placeholder="uber, blinkit, mess"
										/>
									</div>
									<div className="min-w-36 flex-1">
										<GlassSelect
											label={
												<span className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
													Category
												</span>
											}
											value={ruleCat}
											onValueChange={(val) => {
												if (val) setRuleCat(val as ExpenseCategory);
											}}
											options={categorySelectOptions}
											tempo="quick"
											className="w-full"
										/>
									</div>
									<PrimaryButton type="submit" size="sm" disabled={busy}>
										Add rule
									</PrimaryButton>
								</form>
							</GlassCard>
							<div className="flex flex-wrap gap-1.5">
								{rules.map((rule) => (
									<span
										key={rule.id}
										className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1 text-xs backdrop-blur-sm"
									>
										<span>
											<strong>{rule.keyword}</strong> → {rule.category}
										</span>
										<button
											type="button"
											aria-label={`Remove rule ${rule.keyword}`}
											onClick={() => void deletePlanning("rule", rule.id)}
											className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--danger)]"
										>
											×
										</button>
									</span>
								))}
							</div>
						</div>
					) : null}

					{activeTab === "wallets" ? (
						<div className="flex flex-col gap-3">
							<p className="text-xs text-[var(--text-muted)]">
								Track Cash, UPI, or Bank balances separately. Internal transfers never inflate
								expenditures.
							</p>
							<GlassCard tint={0.72} blur={3} className="rounded-2xl p-3.5">
								<form
									onSubmit={(e) => {
										e.preventDefault();
										const minor = parseRupeesToPaise(wBal, { allowZero: true });
										if (!wName.trim() || minor === null) {
											setErrMsg("Enter wallet name and valid starting balance.");
											return;
										}
										void postPlanning(
											{ kind: "wallet", name: wName.trim(), kindType: wKind, balanceMinor: minor },
											`Added ${wName.trim()} wallet.`,
										).then(() => {
											setWName("");
											setWBal("");
										});
									}}
									className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
								>
									<TextField
										label="Wallet name"
										value={wName}
										onChange={(e) => setWName(e.target.value)}
										placeholder="UPI / Cash"
									/>
									<GlassSelect
										label={
											<span className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
												Type
											</span>
										}
										value={wKind}
										onValueChange={(val) => {
											if (val) setWKind(val as typeof wKind);
										}}
										options={[
											{ value: "upi", label: "UPI" },
											{ value: "cash", label: "Cash" },
											{ value: "bank", label: "Bank" },
											{ value: "card", label: "Card" },
										]}
										tempo="quick"
										className="w-full"
									/>
									<AmountField
										label="Balance"
										value={wBal}
										onChange={(e) => setWBal(e.target.value)}
										placeholder="1500"
									/>
									<div className="sm:col-span-3">
										<PrimaryButton type="submit" size="sm" disabled={busy}>
											Add wallet
										</PrimaryButton>
									</div>
								</form>
							</GlassCard>

							<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{wallets.accounts.map((acc) => (
									<GlassCard
										key={acc.id}
										tint={0.8}
										blur={3}
										className="flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs"
									>
										<div>
											<p className="font-primary font-semibold text-[var(--text)]">
												{acc.name}{" "}
												<span className="text-[10px] uppercase text-[var(--text-muted)]">
													({acc.kind})
												</span>
											</p>
											<p className="tabular-nums text-[var(--text-muted)]">
												{formatPaise(acc.balanceMinor, currency)}
											</p>
										</div>
										<IconButton
											icon={faTrash}
											label={`Delete ${acc.name}`}
											size="sm"
											onClick={() => void deletePlanning("wallet", acc.id)}
										/>
									</GlassCard>
								))}
							</div>

							{wallets.accounts.length >= 2 ? (
								<GlassCard tint={0.76} blur={3} className="rounded-2xl p-3 text-xs">
									<form
										onSubmit={(e) => {
											e.preventDefault();
											const minor = parseRupeesToPaise(txAmount);
											if (!txFrom || !txTo || txFrom === txTo || minor === null) {
												setErrMsg("Select two different wallets and a positive transfer amount.");
												return;
											}
											void postPlanning(
												{
													kind: "transfer",
													fromAccountId: txFrom,
													toAccountId: txTo,
													amountMinor: minor,
													transferDate: todayDate,
												},
												"Internal transfer recorded (excluded from spending).",
											).then(() => setTxAmount(""));
										}}
										className="flex flex-wrap items-end gap-2"
									>
										<div className="min-w-32 flex-1">
											<GlassSelect
												label={<span className="sr-only">From wallet</span>}
												placeholder="From..."
												value={txFrom || null}
												onValueChange={(val) => setTxFrom(val ?? "")}
												options={wallets.accounts.map((a) => ({ value: a.id, label: a.name }))}
												tempo="quick"
												className="w-full"
											/>
										</div>
										<div className="min-w-32 flex-1">
											<GlassSelect
												label={<span className="sr-only">To wallet</span>}
												placeholder="To..."
												value={txTo || null}
												onValueChange={(val) => setTxTo(val ?? "")}
												options={wallets.accounts.map((a) => ({ value: a.id, label: a.name }))}
												tempo="quick"
												className="w-full"
											/>
										</div>
										<GlassInput
											size="md"
											type="text"
											inputMode="decimal"
											clearable={false}
											value={txAmount}
											onChange={(e) => setTxAmount(e.target.value)}
											placeholder="₹ Amount"
											className="w-28"
										/>
										<SecondaryButton type="submit" size="sm" disabled={busy}>
											Transfer
										</SecondaryButton>
									</form>
								</GlassCard>
							) : null}
						</div>
					) : null}
				</div>
			) : null}
		</GlassCard>
	);
}
