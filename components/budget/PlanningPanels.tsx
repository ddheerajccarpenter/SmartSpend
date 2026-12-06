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
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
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
			? "border-[var(--danger)] bg-[var(--danger-soft)] text-[var(--danger)]"
			: tone === "warning"
				? "border-[var(--warning)] bg-[var(--warning-soft)] text-[var(--warning)]"
				: "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]";

	return (
		<div
			role="status"
			className={`ss-row-enter flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${bgClass}`}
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

	const catSelId = useId();
	const freqSelId = useId();
	const ruleSelId = useId();
	const wKindId = useId();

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

	return (
		<section className="ss-surface w-full min-w-0 rounded-3xl p-4 sm:p-5">
			<button
				type="button"
				onClick={() => setExpanded((v) => !v)}
				aria-expanded={expanded}
				className="ss-focus flex w-full items-center justify-between gap-2 text-left"
			>
				<div className="min-w-0">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
						Planning & Automation
					</h2>
					<p className="mt-0.5 text-xs text-[var(--text-muted)]">
						Period & category limits, recurring bills, goals, rules, and wallets
					</p>
				</div>
				<span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text-muted)]">
					<FontAwesomeIcon icon={expanded ? faChevronUp : faChevronDown} />
				</span>
			</button>

			{expanded ? (
				<div className="mt-4 flex flex-col gap-4 border-t border-[var(--border)] pt-4">
					<div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Planning sections">
						{(
							[
								{ id: "periods", label: "Limits", icon: faWallet },
								{ id: "recurring", label: "Recurring", icon: faRepeat },
								{ id: "goals", label: "Goals", icon: faPiggyBank },
								{ id: "rules", label: "Rules", icon: faFilter },
								{ id: "wallets", label: "Wallets", icon: faWallet },
							] as const
						).map((tab) => {
							const active = activeTab === tab.id;
							return (
								<button
									key={tab.id}
									type="button"
									role="tab"
									aria-selected={active}
									onClick={() => {
										setActiveTab(tab.id);
										setErrMsg(null);
										setOkMsg(null);
									}}
									className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
										active
											? "ss-chip-pop border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
											: "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
									}`}
								>
									<FontAwesomeIcon icon={tab.icon} className="text-[11px]" />
									<span>{tab.label}</span>
								</button>
							);
						})}
					</div>

					{errMsg ? <ErrorState title="Planning action failed" description={errMsg} /> : null}
					{okMsg ? <p className="text-xs text-[var(--positive)]">{okMsg}</p> : null}

					{activeTab === "periods" ? (
						<div className="flex flex-col gap-4">
							<div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
								<div>
									<p className="font-primary font-semibold text-[var(--text)]">
										Active view: {preferences.budgetPeriodMode}
									</p>
									<p className="text-[11px] text-[var(--text-muted)]">
										Rollover mode:{" "}
										{preferences.budgetRolloverEnabled ? "Enabled" : "Reset each cycle"}
									</p>
								</div>
								<div className="flex flex-wrap gap-1.5">
									{(["monthly", "weekly", "custom"] as BudgetPeriodMode[]).map((mode) => (
										<button
											key={mode}
											type="button"
											onClick={() => void updatePreferences({ budgetPeriodMode: mode })}
											className={`ss-focus font-primary rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${
												preferences.budgetPeriodMode === mode
													? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
													: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
											}`}
										>
											{mode}
										</button>
									))}
									<button
										type="button"
										onClick={() =>
											void updatePreferences({
												budgetRolloverEnabled: !preferences.budgetRolloverEnabled,
											})
										}
										className="ss-focus font-primary rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text)]"
									>
										{preferences.budgetRolloverEnabled ? "Disable rollover" : "Enable rollover"}
									</button>
								</div>
							</div>

							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
									className="ss-surface-secondary flex flex-col gap-2.5 rounded-2xl p-3.5"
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
									className="ss-surface-secondary flex flex-col gap-2.5 rounded-2xl p-3.5"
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
							</div>

							<div className="ss-surface-secondary rounded-2xl p-3.5">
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
									<div className="min-w-32 flex-1">
										<label
											htmlFor={catSelId}
											className="font-primary text-[11px] font-semibold uppercase text-[var(--text)]"
										>
											Category
										</label>
										<select
											id={catSelId}
											value={catTargetCat}
											onChange={(e) => setCatTargetCat(e.target.value as ExpenseCategory)}
											className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
										>
											{EXPENSE_CATEGORIES.map((c) => (
												<option key={c.id} value={c.id}>
													{c.label}
												</option>
											))}
										</select>
									</div>
									<div className="min-w-32 flex-1">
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
													className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-xs"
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
							</div>
						</div>
					) : null}

					{activeTab === "recurring" ? (
						<div className="flex flex-col gap-3">
							<div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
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
							</div>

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
								className="ss-surface-secondary grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 sm:grid-cols-2"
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
								<div>
									<label
										htmlFor={freqSelId}
										className="font-primary text-xs font-semibold uppercase text-[var(--text)]"
									>
										Frequency
									</label>
									<select
										id={freqSelId}
										value={rFreq}
										onChange={(e) => setRFreq(e.target.value as typeof rFreq)}
										className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
									>
										<option value="daily">Daily</option>
										<option value="weekly">Weekly</option>
										<option value="monthly">Monthly</option>
										<option value="yearly">Yearly</option>
									</select>
								</div>
								<div>
									<label
										htmlFor={`${freqSelId}-cat`}
										className="font-primary text-xs font-semibold uppercase text-[var(--text)]"
									>
										Category
									</label>
									<select
										id={`${freqSelId}-cat`}
										value={rCat}
										onChange={(e) => setRCat(e.target.value as ExpenseCategory)}
										className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
									>
										{EXPENSE_CATEGORIES.map((c) => (
											<option key={c.id} value={c.id}>
												{c.label}
											</option>
										))}
									</select>
								</div>
								<DateInput
									label="Next due date"
									value={rStart}
									onChange={(e) => setRStart(e.target.value)}
								/>
								<div className="sm:col-span-2">
									<PrimaryButton type="submit" size="sm" disabled={busy}>
										<FontAwesomeIcon icon={faPlus} className="text-xs" />
										<span>Add schedule</span>
									</PrimaryButton>
								</div>
							</form>

							{recurring.map((item) => (
								<div
									key={item.id}
									className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs"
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
										<button
											type="button"
											aria-label={`Delete ${item.name}`}
											onClick={() => void deletePlanning("recurring", item.id)}
											className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--danger)]"
										>
											<FontAwesomeIcon icon={faTrash} className="text-[11px]" />
										</button>
									</div>
								</div>
							))}
						</div>
					) : null}

					{activeTab === "goals" ? (
						<div className="flex flex-col gap-3">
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
								className="ss-surface-secondary grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 sm:grid-cols-3"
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

							{goals.map((goal) => {
								const pct = Math.min(
									100,
									Math.round((goal.contributedMinor * 100) / goal.targetMinor),
								);
								return (
									<div
										key={goal.id}
										className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
									>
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
												<button
													type="button"
													aria-label={`Delete ${goal.name}`}
													onClick={() => void deletePlanning("goal", goal.id)}
													className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--danger)]"
												>
													<FontAwesomeIcon icon={faTrash} className="text-[11px]" />
												</button>
											</div>
										</div>
										<div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
											<div
												className="ss-bar-grow h-full rounded-full bg-[var(--positive)]"
												style={{ width: `${pct}%` }}
											/>
										</div>
									</div>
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
								className="ss-surface-secondary flex flex-wrap items-end gap-2 rounded-2xl p-3.5"
							>
								<div className="min-w-36 flex-1">
									<TextField
										label="Contains keyword"
										value={ruleKeyword}
										onChange={(e) => setRuleKeyword(e.target.value)}
										placeholder="uber, blinkit, mess"
									/>
								</div>
								<div className="min-w-32 flex-1">
									<label
										htmlFor={ruleSelId}
										className="font-primary text-xs font-semibold uppercase text-[var(--text)]"
									>
										Category
									</label>
									<select
										id={ruleSelId}
										value={ruleCat}
										onChange={(e) => setRuleCat(e.target.value as ExpenseCategory)}
										className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
									>
										{EXPENSE_CATEGORIES.map((c) => (
											<option key={c.id} value={c.id}>
												{c.label}
											</option>
										))}
									</select>
								</div>
								<PrimaryButton type="submit" size="sm" disabled={busy}>
									Add rule
								</PrimaryButton>
							</form>
							<div className="flex flex-wrap gap-1.5">
								{rules.map((rule) => (
									<span
										key={rule.id}
										className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs"
									>
										<span>
											<strong>{rule.keyword}</strong> → {rule.category}
										</span>
										<button
											type="button"
											aria-label={`Remove rule ${rule.keyword}`}
											onClick={() => void deletePlanning("rule", rule.id)}
											className="text-[var(--text-muted)] hover:text-[var(--danger)]"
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
								className="ss-surface-secondary grid grid-cols-1 gap-2.5 rounded-2xl p-3.5 sm:grid-cols-3"
							>
								<TextField
									label="Wallet name"
									value={wName}
									onChange={(e) => setWName(e.target.value)}
									placeholder="UPI / Cash"
								/>
								<div>
									<label
										htmlFor={wKindId}
										className="font-primary text-xs font-semibold uppercase text-[var(--text)]"
									>
										Type
									</label>
									<select
										id={wKindId}
										value={wKind}
										onChange={(e) => setWKind(e.target.value as typeof wKind)}
										className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
									>
										<option value="upi">UPI</option>
										<option value="cash">Cash</option>
										<option value="bank">Bank</option>
										<option value="card">Card</option>
									</select>
								</div>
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

							<div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
								{wallets.accounts.map((acc) => (
									<div
										key={acc.id}
										className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs"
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
										<button
											type="button"
											aria-label={`Delete ${acc.name}`}
											onClick={() => void deletePlanning("wallet", acc.id)}
											className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--danger)]"
										>
											<FontAwesomeIcon icon={faTrash} className="text-[11px]" />
										</button>
									</div>
								))}
							</div>

							{wallets.accounts.length >= 2 ? (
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
									className="flex flex-wrap items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs"
								>
									<select
										aria-label="From wallet"
										value={txFrom}
										onChange={(e) => setTxFrom(e.target.value)}
										className="min-h-10 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3"
									>
										<option value="">From...</option>
										{wallets.accounts.map((a) => (
											<option key={a.id} value={a.id}>
												{a.name}
											</option>
										))}
									</select>
									<select
										aria-label="To wallet"
										value={txTo}
										onChange={(e) => setTxTo(e.target.value)}
										className="min-h-10 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3"
									>
										<option value="">To...</option>
										{wallets.accounts.map((a) => (
											<option key={a.id} value={a.id}>
												{a.name}
											</option>
										))}
									</select>
									<input
										type="text"
										inputMode="decimal"
										value={txAmount}
										onChange={(e) => setTxAmount(e.target.value)}
										placeholder="₹ Amount"
										className="min-h-10 w-24 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3"
									/>
									<SecondaryButton type="submit" size="sm" disabled={busy}>
										Transfer
									</SecondaryButton>
								</form>
							) : null}
						</div>
					) : null}
				</div>
			) : null}
		</section>
	);
}
