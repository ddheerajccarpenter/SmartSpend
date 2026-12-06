"use client";

import {
	faArrowLeft,
	faCheck,
	faCopy,
	faGift,
	faHandshake,
	faPlus,
	faReceipt,
	faRightFromBracket,
	faScaleBalanced,
	faSliders,
	faUsers,
	faWandMagicSparkles,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { useIsViewportActive } from "@/components/DeviceViewportSwitch";
import { DesktopAppShell } from "@/components/desktop/DesktopAppShell";
import { MobileAppShell } from "@/components/mobile/MobileAppShell";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, DateInput, TextField } from "@/components/ui/Inputs";
import { BottomSheet, Modal } from "@/components/ui/Modal";
import {
	EmptyState,
	ErrorState,
	LoadingSkeleton,
	SectionHeader,
	StatusPill,
} from "@/components/ui/States";
import { pushToast } from "@/components/ui/Toast";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/finance/categories";
import { useFinance } from "@/lib/finance/client-context";
import { formatPaise, parseRupeesToPaise } from "@/lib/finance/money";
import { CURRENCY_SYMBOL_MAP, type DisplayCurrency } from "@/lib/finance/preferences";
import type { RoomAiResponse } from "@/lib/gemini/room-tools";
import type { SanitizedRoomView } from "@/lib/rooms/store";
import {
	ROOM_SPLIT_METHODS,
	SETTLEMENT_TYPES,
	settlementTypeLabel,
	type RoomSplitMethod,
	type SettlementType,
} from "@/lib/rooms/types";

type RoomTab = "overview" | "expenses" | "balances" | "settle" | "members" | "settings";

function fmtMoney(minor: number, currency: DisplayCurrency): string {
	if (currency === "INR") return formatPaise(minor, "INR");
	const sym = CURRENCY_SYMBOL_MAP[currency] ?? currency;
	const sign = minor < 0 ? "-" : "";
	return `${sign}${sym}${(Math.abs(minor) / 100).toFixed(2)}`;
}

function RoomDetailContent({ roomId, isDesktop }: { roomId: string; isDesktop: boolean }) {
	const router = useRouter();
	const viewportActive = useIsViewportActive();
	const { summary } = useFinance();
	const myUserId = summary?.profile.id ?? "";
	const todayDate = summary?.todayDate ?? new Date().toISOString().slice(0, 10);

	const [view, setView] = useState<SanitizedRoomView | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [actionErr, setActionErr] = useState<string | null>(null);
	const [actionOk, setActionOk] = useState<string | null>(null);
	const [activeTab, setActiveTab] = useState<RoomTab>("overview");
	const [busy, setBusy] = useState(false);

	// Shared expense creation modal state
	const [expOpen, setExpOpen] = useState(false);
	const [expTitle, setExpTitle] = useState("");
	const [expAmount, setExpAmount] = useState("");
	const [expCategory, setExpCategory] = useState<ExpenseCategory>("Food");
	const [expDate, setExpDate] = useState(todayDate);
	const [showExpDateEditor, setShowExpDateEditor] = useState(false);
	const [expSplitMethod, setExpSplitMethod] = useState<RoomSplitMethod>("equal");
	const [expPayerId, setExpPayerId] = useState("");
	const [selectedParticipants, setSelectedParticipants] = useState<Record<string, boolean>>({});
	const [splitValues, setSplitValues] = useState<Record<string, string>>({});

	// Settle Differently modal state
	const [settleOpen, setSettleOpen] = useState(false);
	const [creditorId, setCreditorId] = useState("");
	const [settleType, setSettleType] = useState<SettlementType>("purchase_item");
	const [settleValue, setSettleValue] = useState("");
	const [cashPart, setCashPart] = useState("");
	const [itemDesc, setItemDesc] = useState("");
	const [itemUrl, setItemUrl] = useState("");
	const [settleNotes, setSettleNotes] = useState("");

	// Offer transition inputs
	const [fulfillDrafts, setFulfillDrafts] = useState<Record<string, string>>({});
	const [confirmCreditDrafts, setConfirmCreditDrafts] = useState<Record<string, string>>({});

	// Invite state
	const [createdInviteUrl, setCreatedInviteUrl] = useState("");
	const [createdInviteCode, setCreatedInviteCode] = useState("");

	// Extras (shopping + recurring + comments + AI)
	const [shopName, setShopName] = useState("");
	const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
	const [aiPrompt, setAiPrompt] = useState("");
	const [aiReply, setAiReply] = useState<RoomAiResponse | null>(null);
	const [aiBusy, setAiBusy] = useState(false);

	const expCatId = useId();
	const expMethodId = useId();
	const expPayerFieldId = useId();
	const settleCreditorId = useId();
	const settleTypeId = useId();

	const loadRoom = useCallback(async () => {
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
				method: "GET",
				cache: "no-store",
			});
			const data = (await res.json().catch(() => ({}))) as SanitizedRoomView & { error?: string };
			if (!res.ok || !data.room) throw new Error(data.error || "Unable to load Room.");
			setView(data);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to load Room.");
		} finally {
			setLoading(false);
		}
	}, [roomId]);

	useEffect(() => {
		if (!viewportActive) return;
		void loadRoom();
		const interval = setInterval(() => {
			if (!document.hidden) void loadRoom();
		}, 10_000);
		const onFocus = () => {
			if (!document.hidden) void loadRoom();
		};
		window.addEventListener("focus", onFocus);
		document.addEventListener("visibilitychange", onFocus);
		return () => {
			clearInterval(interval);
			window.removeEventListener("focus", onFocus);
			document.removeEventListener("visibilitychange", onFocus);
		};
	}, [loadRoom, viewportActive]);

	const activeMembers = useMemo(
		() => view?.room.members.filter((m) => m.status === "active") ?? [],
		[view?.room.members],
	);

	const memberNameMap = useMemo(() => {
		const map = new Map<string, string>();
		for (const m of view?.room.members ?? []) {
			map.set(m.userId, m.displayLabel);
		}
		return map;
	}, [view?.room.members]);

	const openExpenseModal = useCallback(
		(prefill?: RoomAiResponse["expenseDraft"]) => {
			if (!view) return;
			setActionErr(null);
			setExpTitle(prefill?.title ?? "");
			setExpAmount(prefill ? String(prefill.totalAmountMinor / 100) : "");
			setExpCategory(prefill?.category ?? "Food");
			setExpDate(todayDate);
			setShowExpDateEditor(false);
			setExpSplitMethod(prefill?.splitMethod ?? view.room.defaultSplitMethod);
			setExpPayerId(myUserId || activeMembers[0]?.userId || "");
			const allChecked: Record<string, boolean> = {};
			const initVals: Record<string, string> = {};
			for (const m of activeMembers) {
				allChecked[m.userId] = true;
				initVals[m.userId] = view.room.defaultSplitMethod === "weighted" ? "1" : "";
			}
			setSelectedParticipants(allChecked);
			setSplitValues(initVals);
			setExpOpen(true);
		},
		[view, todayDate, myUserId, activeMembers],
	);

	const openSettleModal = useCallback(
		(prefill?: {
			creditorUserId: string;
			proposedValueMinor: number;
			itemDescription?: string;
			settlementType?: SettlementType;
		}) => {
			setActionErr(null);
			setCreditorId(prefill?.creditorUserId ?? "");
			setSettleValue(prefill ? String(prefill.proposedValueMinor / 100) : "");
			setSettleType(prefill?.settlementType ?? "purchase_item");
			setCashPart("");
			setItemDesc(prefill?.itemDescription ?? "");
			setItemUrl("");
			setSettleNotes("");
			setSettleOpen(true);
		},
		[],
	);

	const closeExpModal = useCallback(() => {
		if (!busy) setExpOpen(false);
	}, [busy]);

	const closeSettleModal = useCallback(() => {
		if (!busy) setSettleOpen(false);
	}, [busy]);

	const handleCreateExpense = async () => {
		if (!view) return;
		setActionErr(null);
		const totalMinor = parseRupeesToPaise(expAmount);
		if (!expTitle.trim() || totalMinor === null) {
			setActionErr("Enter description and valid positive amount.");
			return;
		}
		const chosen = activeMembers.filter((m) => selectedParticipants[m.userId]);
		if (chosen.length === 0) {
			setActionErr("Select at least one participant.");
			return;
		}
		const participants = chosen.map((m) => {
			const raw = splitValues[m.userId] ?? "";
			if (expSplitMethod === "exact") {
				return { userId: m.userId, value: parseRupeesToPaise(raw, { allowZero: true }) ?? -1 };
			}
			if (expSplitMethod === "percentage" || expSplitMethod === "weighted") {
				return { userId: m.userId, value: Number.parseFloat(raw || "0") };
			}
			return { userId: m.userId };
		});

		setBusy(true);
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/expenses`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					title: expTitle.trim(),
					totalAmountMinor: totalMinor,
					category: expCategory,
					expenseDate: expDate,
					splitMethod: expSplitMethod,
					payers: [{ payerUserId: expPayerId || myUserId, amountPaidMinor: totalMinor }],
					participants,
				}),
			});
			const data = (await res.json().catch(() => ({}))) as SanitizedRoomView & { error?: string };
			if (!res.ok || !data.room) throw new Error(data.error || "Unable to add shared expense.");
			const addedTitle = expTitle.trim();
			setView(data);
			setExpOpen(false);
			setActionOk("Shared expense recorded.");
			pushToast({
				title: "Shared expense added",
				detail: addedTitle,
				tone: "success",
			});
		} catch (err) {
			setActionErr(err instanceof Error ? err.message : "Unable to add shared expense.");
		} finally {
			setBusy(false);
		}
	};

	const handleProposeSettlement = async () => {
		setActionErr(null);
		const totalMinor = parseRupeesToPaise(settleValue);
		const cashMinor = cashPart.trim()
			? (parseRupeesToPaise(cashPart, { allowZero: true }) ?? -1)
			: 0;
		if (!creditorId || totalMinor === null || cashMinor < 0 || !itemDesc.trim()) {
			setActionErr("Select creditor, description, and valid agreed value.");
			return;
		}
		setBusy(true);
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/settlements`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					creditorUserId: creditorId,
					settlementType: settleType,
					proposedValueMinor: totalMinor,
					cashComponentMinor: cashMinor,
					itemDescription: itemDesc.trim(),
					externalUrl: itemUrl.trim(),
					notes: settleNotes.trim(),
				}),
			});
			const data = (await res.json().catch(() => ({}))) as {
				view?: SanitizedRoomView;
				error?: string;
			};
			if (!res.ok || !data.view) throw new Error(data.error || "Unable to submit proposal.");
			const sentDesc = itemDesc.trim();
			setView(data.view);
			setSettleOpen(false);
			setActiveTab("settle");
			setActionOk("Settlement proposal sent to creditor.");
			pushToast({
				title: "Settle Differently proposal sent",
				detail: sentDesc,
				tone: "success",
			});
		} catch (err) {
			setActionErr(err instanceof Error ? err.message : "Unable to submit proposal.");
		} finally {
			setBusy(false);
		}
	};

	const transitionOffer = async (
		offerId: string,
		action: "accept" | "reject" | "cancel" | "submit_fulfillment" | "confirm_settle" | "dispute",
		extra?: { note?: string; creditedValueMinor?: number },
	) => {
		setActionErr(null);
		setBusy(true);
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/settlements`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					offerId,
					action,
					note: extra?.note,
					creditedValueMinor: extra?.creditedValueMinor,
					idempotencyKey: `${action}:${offerId}:${Date.now()}`,
				}),
			});
			const data = (await res.json().catch(() => ({}))) as SanitizedRoomView & { error?: string };
			if (!res.ok || !data.room) throw new Error(data.error || "Unable to update settlement.");
			setView(data);
			const okLabel = `Settlement ${action.replace("_", " ")} updated`;
			setActionOk(`${okLabel}.`);
			pushToast({
				title: okLabel,
				tone: action === "cancel" || action === "reject" ? "info" : "success",
			});
		} catch (err) {
			setActionErr(err instanceof Error ? err.message : "Unable to update settlement.");
		} finally {
			setBusy(false);
		}
	};

	const respondShare = async (expenseId: string, decision: "accepted" | "disputed") => {
		setActionErr(null);
		setBusy(true);
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/expenses`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ expenseId, decision }),
			});
			const data = (await res.json().catch(() => ({}))) as SanitizedRoomView & { error?: string };
			if (!res.ok || !data.room) throw new Error(data.error || "Unable to update share.");
			setView(data);
			pushToast({
				title: decision === "accepted" ? "Shared split accepted" : "Shared split disputed",
				tone: decision === "accepted" ? "success" : "info",
			});
		} catch (err) {
			setActionErr(err instanceof Error ? err.message : "Unable to respond.");
		} finally {
			setBusy(false);
		}
	};

	const runRoomAi = async () => {
		if (!aiPrompt.trim() || aiBusy) return;
		setAiBusy(true);
		setActionErr(null);
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(roomId)}/ai`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: aiPrompt.trim() }),
			});
			const data = (await res.json().catch(() => ({}))) as RoomAiResponse & { error?: string };
			if (!res.ok || !data.answer) throw new Error(data.error || "Room AI unavailable.");
			setAiReply(data);
		} catch (err) {
			setActionErr(err instanceof Error ? err.message : "Room AI request failed.");
		} finally {
			setAiBusy(false);
		}
	};

	if (loading) return <LoadingSkeleton rows={4} label="Loading Room ledger" />;
	if (error || !view) {
		return (
			<ErrorState
				title="Unable to access Room"
				description={error || "Room not found."}
				action={
					<Link href="/rooms" className="font-primary text-xs underline">
						Back to Rooms
					</Link>
				}
			/>
		);
	}

	const { room, ledger, myRole, myMember } = view;
	const cur = room.currencyCode;
	const myLedger = ledger.balances.find((b) => b.userId === myUserId);
	const myDebts = ledger.pairwiseDebts.filter((d) => d.debtorUserId === myUserId);

	const Container = isDesktop ? Modal : BottomSheet;

	return (
		<>
			<div className="flex flex-col gap-4 sm:gap-6">
				<div className="border-b border-[var(--border)] pb-4">
					<div className="mb-2 flex items-center gap-2">
						<Link
							href="/rooms"
							className="ss-focus font-primary inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
						>
							<FontAwesomeIcon icon={faArrowLeft} className="text-[11px]" />
							<span>All Rooms</span>
						</Link>
						<StatusPill>{room.roomType}</StatusPill>
						<StatusPill>{cur}</StatusPill>
					</div>
					<SectionHeader
						title={room.name}
						subtitle={
							room.description || `${activeMembers.length} active members · Role: ${myRole}`
						}
						action={
							<div className="flex flex-wrap gap-2">
								{myDebts.length > 0 ? (
									<SecondaryButton
										size="sm"
										onClick={() =>
											openSettleModal({
												creditorUserId: myDebts[0].creditorUserId,
												proposedValueMinor: myDebts[0].amountMinor,
											})
										}
									>
										<FontAwesomeIcon icon={faHandshake} className="text-xs" />
										<span>Settle Differently</span>
									</SecondaryButton>
								) : null}
								<PrimaryButton size="sm" onClick={() => openExpenseModal()}>
									<FontAwesomeIcon icon={faPlus} className="text-xs" />
									<span>Add expense</span>
								</PrimaryButton>
							</div>
						}
					/>
				</div>

				<div
					className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
					role="tablist"
					aria-label="Room sections"
				>
					{(
						[
							{ id: "overview", label: "Overview" },
							{ id: "expenses", label: `Expenses (${room.expenses.length})` },
							{ id: "balances", label: "Balances" },
							{ id: "settle", label: `Settle Differently (${room.settlements.length})` },
							{ id: "members", label: `Members (${activeMembers.length})` },
							{ id: "settings", label: "Settings" },
						] as const
					).map((t) => {
						const active = activeTab === t.id;
						return (
							<button
								key={t.id}
								type="button"
								role="tab"
								aria-selected={active}
								onClick={() => setActiveTab(t.id)}
								className={`ss-pressable ss-focus font-primary shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold ${
									active
										? "ss-chip-pop border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
										: "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
								}`}
							>
								{t.label}
							</button>
						);
					})}
				</div>

				{actionErr ? <ErrorState title="Action blocked" description={actionErr} /> : null}
				{actionOk ? <p className="text-xs text-[var(--positive)]">{actionOk}</p> : null}

				{activeTab === "overview" ? (
					<div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
						<div className="flex flex-col gap-4 lg:col-span-7">
							<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
								<div className="ss-surface rounded-2xl p-3.5">
									<span className="text-[11px] uppercase text-[var(--text-muted)]">Room spend</span>
									<p className="tabular-nums font-display mt-1 text-lg font-bold">
										{fmtMoney(ledger.totalRoomSpendMinor, cur)}
									</p>
								</div>
								<div className="ss-surface rounded-2xl p-3.5">
									<span className="text-[11px] uppercase text-[var(--text-muted)]">
										Your cash paid
									</span>
									<p className="tabular-nums font-display mt-1 text-lg font-bold">
										{fmtMoney(myLedger?.totalPaidMinor ?? 0, cur)}
									</p>
								</div>
								<div className="ss-surface rounded-2xl p-3.5">
									<span className="text-[11px] uppercase text-[var(--text-muted)]">Your share</span>
									<p className="tabular-nums font-display mt-1 text-lg font-bold">
										{fmtMoney(myLedger?.personalShareMinor ?? 0, cur)}
									</p>
								</div>
								<div className="ss-surface rounded-2xl p-3.5">
									<span className="text-[11px] uppercase text-[var(--text-muted)]">
										Net balance
									</span>
									<p
										className={`tabular-nums font-display mt-1 text-lg font-bold ${
											(myLedger?.netBalanceMinor ?? 0) > 0
												? "text-[var(--positive)]"
												: (myLedger?.netBalanceMinor ?? 0) < 0
													? "text-[var(--danger)]"
													: "text-[var(--text)]"
										}`}
									>
										{(myLedger?.netBalanceMinor ?? 0) > 0 ? "+" : ""}
										{fmtMoney(myLedger?.netBalanceMinor ?? 0, cur)}
									</p>
								</div>
							</div>

							<section className="ss-surface rounded-3xl p-4 sm:p-5">
								<div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
									<FontAwesomeIcon
										icon={faWandMagicSparkles}
										className="text-xs text-[var(--text-muted)]"
									/>
									<h3 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
										Ask Room AI
									</h3>
								</div>
								<form
									onSubmit={(e) => {
										e.preventDefault();
										void runRoomAi();
									}}
									className="mt-3 flex gap-2"
								>
									<input
										type="text"
										value={aiPrompt}
										onChange={(e) => setAiPrompt(e.target.value)}
										placeholder='e.g. "Split ₹600 groceries" or "Who owes whom?"'
										className="ss-focus min-h-11 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs"
									/>
									<PrimaryButton type="submit" size="sm" disabled={aiBusy || !aiPrompt.trim()}>
										{aiBusy ? "..." : "Ask"}
									</PrimaryButton>
								</form>
								{aiReply ? (
									<div className="mt-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
										<p className="text-[var(--text)]">{aiReply.answer}</p>
										{aiReply.expenseDraft ? (
											<div className="mt-2">
												<PrimaryButton
													size="sm"
													onClick={() => openExpenseModal(aiReply.expenseDraft)}
												>
													Review & Add Expense
												</PrimaryButton>
											</div>
										) : null}
										{aiReply.settlementDraft ? (
											<div className="mt-2">
												<SecondaryButton
													size="sm"
													onClick={() => openSettleModal(aiReply.settlementDraft)}
												>
													Review Settle Differently Proposal
												</SecondaryButton>
											</div>
										) : null}
									</div>
								) : null}
							</section>
						</div>

						<div className="flex flex-col gap-4 lg:col-span-5">
							<section className="ss-surface rounded-3xl p-4 sm:p-5">
								<h3 className="font-primary border-b border-[var(--border)] pb-2.5 text-xs font-bold uppercase">
									Who owes whom
								</h3>
								{ledger.pairwiseDebts.length === 0 ? (
									<p className="mt-3 text-xs text-[var(--text-muted)]">
										All confirmed balances are settled.
									</p>
								) : (
									<ul className="mt-3 flex flex-col gap-2">
										{ledger.pairwiseDebts.map((d) => (
											<li
												key={`${d.debtorUserId}-${d.creditorUserId}`}
												className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
											>
												<span>
													<strong>{d.debtorUserId === myUserId ? "You" : d.debtorLabel}</strong>{" "}
													owes{" "}
													<strong>{d.creditorUserId === myUserId ? "you" : d.creditorLabel}</strong>
												</span>
												<div className="flex items-center gap-2">
													<strong className="tabular-nums">{fmtMoney(d.amountMinor, cur)}</strong>
													{d.debtorUserId === myUserId ? (
														<SecondaryButton
															size="sm"
															onClick={() =>
																openSettleModal({
																	creditorUserId: d.creditorUserId,
																	proposedValueMinor: d.amountMinor,
																})
															}
														>
															Settle
														</SecondaryButton>
													) : null}
												</div>
											</li>
										))}
									</ul>
								)}
							</section>

							<section className="ss-surface rounded-3xl p-4 sm:p-5">
								<h3 className="font-primary border-b border-[var(--border)] pb-2.5 text-xs font-bold uppercase">
									Recent Room activity
								</h3>
								<ul className="mt-3 flex flex-col gap-2">
									{room.activity.slice(0, 6).map((act) => (
										<li key={act.id} className="text-xs text-[var(--text-muted)]">
											<span className="text-[var(--text)]">{act.summary}</span> ·{" "}
											<span>{act.createdAt.slice(0, 10)}</span>
										</li>
									))}
								</ul>
							</section>
						</div>
					</div>
				) : null}

				{activeTab === "expenses" ? (
					<div className="flex flex-col gap-3">
						{room.expenses.length === 0 ? (
							<EmptyState
								icon={faReceipt}
								title="No shared expenses yet"
								description="Add your first shared bill with Equal, Exact, Percentage, or Weighted splits."
								action={
									<PrimaryButton size="sm" onClick={() => openExpenseModal()}>
										Add shared expense
									</PrimaryButton>
								}
							/>
						) : (
							room.expenses.map((exp) => {
								const myShare = exp.shares.find((s) => s.participantUserId === myUserId);
								const canRespond = myShare && myShare.status === "pending";
								return (
									<div key={exp.id} className="ss-surface rounded-3xl p-4">
										<div className="flex flex-wrap items-start justify-between gap-2">
											<div>
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="font-primary text-sm font-bold text-[var(--text)]">
														{exp.title}
													</h3>
													<StatusPill
														tone={
															exp.status === "accepted"
																? "positive"
																: exp.status === "disputed"
																	? "warning"
																	: "neutral"
														}
													>
														{exp.status}
													</StatusPill>
												</div>
												<p className="mt-1 text-xs text-[var(--text-muted)]">
													{exp.category} · {exp.expenseDate} · {exp.splitMethod} split · Paid by{" "}
													{exp.payers
														.map(
															(p) =>
																`${memberNameMap.get(p.payerUserId) ?? "Member"} (${fmtMoney(p.amountPaidMinor, cur)})`,
														)
														.join(", ")}
												</p>
											</div>
											<strong className="tabular-nums font-display text-lg">
												{fmtMoney(exp.totalAmountMinor, cur)}
											</strong>
										</div>

										<div className="mt-3 flex flex-wrap gap-1.5">
											{exp.shares.map((s) => (
												<span
													key={s.participantUserId}
													className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-[11px]"
												>
													{s.participantUserId === myUserId
														? "You"
														: (memberNameMap.get(s.participantUserId) ?? "Member")}
													:{" "}
													<strong className="tabular-nums">
														{fmtMoney(s.shareAmountMinor, cur)}
													</strong>{" "}
													({s.status})
												</span>
											))}
										</div>

										{canRespond ? (
											<div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border)] pt-3">
												<PrimaryButton
													size="sm"
													disabled={busy}
													onClick={() => void respondShare(exp.id, "accepted")}
												>
													<FontAwesomeIcon icon={faCheck} className="text-xs" />
													<span>Accept my share</span>
												</PrimaryButton>
												<SecondaryButton
													size="sm"
													disabled={busy}
													onClick={() => void respondShare(exp.id, "disputed")}
												>
													<FontAwesomeIcon icon={faXmark} className="text-xs" />
													<span>Dispute</span>
												</SecondaryButton>
											</div>
										) : null}

										<div className="mt-3 border-t border-[var(--border)] pt-2.5">
											{exp.comments.map((c) => (
												<p key={c.id} className="text-[11px] text-[var(--text-muted)]">
													<strong className="text-[var(--text)]">{c.authorLabel}: </strong>
													{c.body}
												</p>
											))}
											<form
												onSubmit={(e) => {
													e.preventDefault();
													const body = commentDrafts[exp.id]?.trim();
													if (!body) return;
													void fetch(`/api/rooms/${encodeURIComponent(roomId)}/extras`, {
														method: "POST",
														headers: { "Content-Type": "application/json" },
														body: JSON.stringify({ kind: "comment", expenseId: exp.id, body }),
													})
														.then((r) => r.json())
														.then((d) => {
															const next = d as SanitizedRoomView;
															if (next.room) {
																setView(next);
																setCommentDrafts((prev) => ({ ...prev, [exp.id]: "" }));
															}
														});
												}}
												className="mt-2 flex gap-1.5"
											>
												<input
													type="text"
													value={commentDrafts[exp.id] ?? ""}
													onChange={(e) =>
														setCommentDrafts((prev) => ({ ...prev, [exp.id]: e.target.value }))
													}
													placeholder="Add comment..."
													className="min-h-9 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
												/>
												<SecondaryButton type="submit" size="sm">
													Post
												</SecondaryButton>
											</form>
										</div>
									</div>
								);
							})
						)}
					</div>
				) : null}

				{activeTab === "balances" ? (
					<div className="flex flex-col gap-4">
						<section className="ss-surface rounded-3xl p-4 sm:p-5">
							<div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
								<div className="flex items-center gap-2">
									<FontAwesomeIcon
										icon={faScaleBalanced}
										className="text-xs text-[var(--text-muted)]"
									/>
									<h3 className="font-primary text-xs font-bold uppercase">
										Deterministic member ledger
									</h3>
								</div>
								<StatusPill tone={ledger.reconciliationDeltaMinor === 0 ? "positive" : "warning"}>
									Ledger check: Δ {fmtMoney(ledger.reconciliationDeltaMinor, cur)}
								</StatusPill>
							</div>
							<div className="mt-3 flex flex-col gap-2.5">
								{ledger.balances.map((b) => (
									<div
										key={b.userId}
										className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-xs"
									>
										<div>
											<p className="font-primary font-semibold text-[var(--text)]">
												{b.userId === myUserId ? `${b.displayLabel} (You)` : b.displayLabel}{" "}
												{b.status !== "active" ? `(${b.status})` : ""}
											</p>
											<p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
												Paid: {fmtMoney(b.totalPaidMinor, cur)} · Share:{" "}
												{fmtMoney(b.personalShareMinor, cur)} · Settled sent:{" "}
												{fmtMoney(b.settlementSentMinor, cur)} · Settled rcvd:{" "}
												{fmtMoney(b.settlementReceivedMinor, cur)}
											</p>
										</div>
										<strong
											className={`tabular-nums font-display text-base ${
												b.netBalanceMinor > 0
													? "text-[var(--positive)]"
													: b.netBalanceMinor < 0
														? "text-[var(--danger)]"
														: "text-[var(--text)]"
											}`}
										>
											{b.netBalanceMinor > 0 ? "+" : ""}
											{fmtMoney(b.netBalanceMinor, cur)}
										</strong>
									</div>
								))}
							</div>
						</section>
					</div>
				) : null}

				{activeTab === "settle" ? (
					<div className="flex flex-col gap-4">
						<div className="ss-surface flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
							<div>
								<h3 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Settle Differently
								</h3>
								<p className="mt-0.5 text-xs text-[var(--text-muted)]">
									Propose non-cash repayments (buy an agreed item, groceries, gift, or cash + item
									mix). Debts reduce only after creditor confirms delivery.
								</p>
							</div>
							<PrimaryButton
								size="sm"
								disabled={myDebts.length === 0}
								onClick={() =>
									openSettleModal(
										myDebts[0]
											? {
													creditorUserId: myDebts[0].creditorUserId,
													proposedValueMinor: myDebts[0].amountMinor,
												}
											: undefined,
									)
								}
							>
								<FontAwesomeIcon icon={faGift} className="text-xs" />
								<span>New proposal</span>
							</PrimaryButton>
						</div>

						{room.settlements.length === 0 ? (
							<EmptyState
								icon={faHandshake}
								title="No settlement offers yet"
								description="When someone owes money in this Room, they can settle via cash, UPI, or an agreed item/grocery purchase."
							/>
						) : (
							room.settlements.map((offer) => {
								const isDebtor = offer.debtorUserId === myUserId;
								const isCreditor = offer.creditorUserId === myUserId;
								const debtorName = memberNameMap.get(offer.debtorUserId) ?? "Debtor";
								const creditorName = memberNameMap.get(offer.creditorUserId) ?? "Creditor";
								return (
									<div key={offer.id} className="ss-surface rounded-3xl p-4">
										<div className="flex flex-wrap items-start justify-between gap-2">
											<div>
												<div className="flex flex-wrap items-center gap-2">
													<span className="font-primary text-sm font-bold text-[var(--text)]">
														{offer.itemDescription}
													</span>
													<StatusPill
														tone={
															offer.status === "settled"
																? "positive"
																: offer.status === "disputed" || offer.status === "rejected"
																	? "warning"
																	: "neutral"
														}
													>
														{offer.status}
													</StatusPill>
													<StatusPill>{settlementTypeLabel(offer.settlementType)}</StatusPill>
												</div>
												<p className="mt-1 text-xs text-[var(--text-muted)]">
													{debtorName} → {creditorName} · Proposed value{" "}
													{fmtMoney(offer.proposedValueMinor, cur)}
													{offer.cashComponentMinor > 0
														? ` (includes ${fmtMoney(offer.cashComponentMinor, cur)} cash)`
														: ""}
												</p>
												{offer.fulfillmentNote ? (
													<p className="mt-1 text-xs text-[var(--text)]">
														Delivery note: {offer.fulfillmentNote}
													</p>
												) : null}
											</div>
											<strong className="tabular-nums font-display text-lg">
												{fmtMoney(offer.creditedValueMinor ?? offer.proposedValueMinor, cur)}
											</strong>
										</div>

										<div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
											{isCreditor && offer.status === "proposed" ? (
												<>
													<PrimaryButton
														size="sm"
														disabled={busy}
														onClick={() => void transitionOffer(offer.id, "accept")}
													>
														Accept offer
													</PrimaryButton>
													<SecondaryButton
														size="sm"
														disabled={busy}
														onClick={() => void transitionOffer(offer.id, "reject")}
													>
														Reject
													</SecondaryButton>
												</>
											) : null}

											{isDebtor &&
											(offer.status === "accepted" ||
												offer.status === "fulfillment_pending" ||
												offer.status === "disputed") ? (
												<div className="flex w-full flex-wrap items-center gap-2">
													<input
														type="text"
														value={fulfillDrafts[offer.id] ?? ""}
														onChange={(e) =>
															setFulfillDrafts((p) => ({ ...p, [offer.id]: e.target.value }))
														}
														placeholder="Delivery / receipt note..."
														className="min-h-10 min-w-44 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
													/>
													<PrimaryButton
														size="sm"
														disabled={busy}
														onClick={() =>
															void transitionOffer(offer.id, "submit_fulfillment", {
																note: fulfillDrafts[offer.id] || "Delivered",
															})
														}
													>
														Mark delivered
													</PrimaryButton>
												</div>
											) : null}

											{isCreditor && offer.status === "submitted" ? (
												<div className="flex w-full flex-wrap items-center gap-2">
													<input
														type="text"
														inputMode="decimal"
														value={
															confirmCreditDrafts[offer.id] ??
															String(offer.proposedValueMinor / 100)
														}
														onChange={(e) =>
															setConfirmCreditDrafts((p) => ({
																...p,
																[offer.id]: e.target.value,
															}))
														}
														placeholder="Agreed credited value"
														className="tabular-nums min-h-10 w-32 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
													/>
													<PrimaryButton
														size="sm"
														disabled={busy}
														onClick={() => {
															const raw =
																confirmCreditDrafts[offer.id] ??
																String(offer.proposedValueMinor / 100);
															const credited = parseRupeesToPaise(raw);
															if (!credited) {
																setActionErr("Enter positive credited amount.");
																return;
															}
															void transitionOffer(offer.id, "confirm_settle", {
																creditedValueMinor: credited,
															});
														}}
													>
														Confirm receipt & settle
													</PrimaryButton>
													<SecondaryButton
														size="sm"
														disabled={busy}
														onClick={() => void transitionOffer(offer.id, "dispute")}
													>
														Dispute
													</SecondaryButton>
												</div>
											) : null}

											{isDebtor && (offer.status === "proposed" || offer.status === "accepted") ? (
												<SecondaryButton
													size="sm"
													disabled={busy}
													onClick={() => void transitionOffer(offer.id, "cancel")}
												>
													Cancel offer
												</SecondaryButton>
											) : null}
										</div>
									</div>
								);
							})
						)}
					</div>
				) : null}

				{activeTab === "members" ? (
					<div className="flex flex-col gap-4">
						{myRole === "owner" || myRole === "admin" ? (
							<section className="ss-surface rounded-3xl p-4 sm:p-5">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div>
										<h3 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
											Invite members
										</h3>
										<p className="text-xs text-[var(--text-muted)]">
											Invites store a SHA-256 digest only and require authentication to accept.
										</p>
									</div>
									<PrimaryButton
										size="sm"
										disabled={busy}
										onClick={() => {
											setActionErr(null);
											void fetch(`/api/rooms/${encodeURIComponent(roomId)}/invites`, {
												method: "POST",
												headers: { "Content-Type": "application/json" },
												body: JSON.stringify({ expiresInHours: 72, maxUses: 10 }),
											})
												.then((r) => r.json())
												.then((raw) => {
													const d = raw as {
														inviteCode?: string;
														inviteUrl?: string;
														error?: string;
													};
													if (d.inviteCode && d.inviteUrl) {
														setCreatedInviteCode(d.inviteCode);
														setCreatedInviteUrl(d.inviteUrl);
														void loadRoom();
													} else if (d.error) {
														setActionErr(d.error);
													}
												});
										}}
									>
										Create invite link
									</PrimaryButton>
								</div>
								{createdInviteCode ? (
									<div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
										<div className="min-w-0 flex-1">
											<p className="font-primary font-semibold">Invite code: {createdInviteCode}</p>
											<p className="truncate text-[11px] text-[var(--text-muted)]">
												{createdInviteUrl}
											</p>
										</div>
										<SecondaryButton
											size="sm"
											onClick={() => {
												void navigator.clipboard?.writeText(createdInviteUrl);
												setActionOk("Invite link copied.");
											}}
										>
											<FontAwesomeIcon icon={faCopy} className="text-xs" />
											<span>Copy</span>
										</SecondaryButton>
									</div>
								) : null}
							</section>
						) : null}

						<section className="ss-surface rounded-3xl p-4 sm:p-5">
							<h3 className="font-primary border-b border-[var(--border)] pb-2.5 text-xs font-bold uppercase">
								Room members
							</h3>
							<div className="mt-3 flex flex-col gap-2">
								{activeMembers.map((m) => (
									<div
										key={m.userId}
										className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs"
									>
										<div className="flex items-center gap-2">
											<FontAwesomeIcon icon={faUsers} className="text-[var(--text-muted)]" />
											<span className="font-primary font-semibold">
												{m.userId === myUserId ? `${m.displayLabel} (You)` : m.displayLabel}
											</span>
											<StatusPill>{m.role}</StatusPill>
										</div>
										<div className="flex flex-wrap gap-1.5">
											{myRole === "owner" && m.userId !== myUserId ? (
												<SecondaryButton
													size="sm"
													onClick={() =>
														void fetch(`/api/rooms/${encodeURIComponent(roomId)}/members`, {
															method: "PATCH",
															headers: { "Content-Type": "application/json" },
															body: JSON.stringify({
																action: "set_role",
																targetUserId: m.userId,
																newRole: m.role === "admin" ? "member" : "admin",
															}),
														}).then(() => void loadRoom())
													}
												>
													{m.role === "admin" ? "Make member" : "Make admin"}
												</SecondaryButton>
											) : null}
											{(myRole === "owner" || (myRole === "admin" && m.role === "member")) &&
											m.userId !== myUserId ? (
												<SecondaryButton
													size="sm"
													onClick={() =>
														void fetch(`/api/rooms/${encodeURIComponent(roomId)}/members`, {
															method: "DELETE",
															headers: { "Content-Type": "application/json" },
															body: JSON.stringify({ targetUserId: m.userId }),
														}).then(() => void loadRoom())
													}
												>
													Remove
												</SecondaryButton>
											) : null}
										</div>
									</div>
								))}
							</div>

							<div className="mt-4 border-t border-[var(--border)] pt-3">
								<SecondaryButton
									size="sm"
									onClick={() => {
										void fetch(`/api/rooms/${encodeURIComponent(roomId)}/members`, {
											method: "PATCH",
											headers: { "Content-Type": "application/json" },
											body: JSON.stringify({ action: "leave" }),
										})
											.then((r) => r.json())
											.then((raw) => {
												const d = raw as { left?: boolean; error?: string };
												if (d.left) {
													router.replace("/rooms");
												} else if (d.error) {
													setActionErr(d.error);
												}
											});
									}}
								>
									<FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
									<span>Leave Room</span>
								</SecondaryButton>
							</div>
						</section>
					</div>
				) : null}

				{activeTab === "settings" ? (
					<div className="flex flex-col gap-4">
						<section className="ss-surface rounded-3xl p-4 sm:p-5">
							<div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
								<FontAwesomeIcon icon={faSliders} className="text-xs text-[var(--text-muted)]" />
								<h3 className="font-primary text-xs font-bold uppercase">
									Room preferences & list
								</h3>
							</div>
							<label className="mt-3 flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
								<span>Auto-accept shared expense splits created by other members in this Room</span>
								<input
									type="checkbox"
									checked={myMember.autoAcceptExpenses}
									onChange={(e) => {
										void fetch(`/api/rooms/${encodeURIComponent(roomId)}`, {
											method: "PATCH",
											headers: { "Content-Type": "application/json" },
											body: JSON.stringify({ autoAcceptForSelf: e.target.checked }),
										})
											.then((r) => r.json())
											.then((raw) => {
												const next = raw as SanitizedRoomView;
												if (next.room) setView(next);
											});
									}}
									className="h-4 w-4 accent-[var(--accent)]"
								/>
							</label>

							<div className="mt-4">
								<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
									Shared shopping list
								</p>
								<form
									onSubmit={(e) => {
										e.preventDefault();
										if (!shopName.trim()) return;
										void fetch(`/api/rooms/${encodeURIComponent(roomId)}/extras`, {
											method: "POST",
											headers: { "Content-Type": "application/json" },
											body: JSON.stringify({ kind: "shopping", name: shopName.trim() }),
										})
											.then((r) => r.json())
											.then((raw) => {
												const next = raw as SanitizedRoomView;
												if (next.room) {
													setView(next);
													setShopName("");
													pushToast({ title: "Added to shared shopping list", tone: "success" });
												}
											});
									}}
									className="mt-2 flex gap-2"
								>
									<input
										type="text"
										value={shopName}
										onChange={(e) => setShopName(e.target.value)}
										placeholder="Add shared flat item..."
										className="min-h-10 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs"
									/>
									<SecondaryButton type="submit" size="sm">
										Add
									</SecondaryButton>
								</form>
								<ul className="mt-2 flex flex-col gap-1.5">
									{room.shoppingList.map((item) => (
										<li
											key={item.id}
											className="flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
										>
											<button
												type="button"
												onClick={() =>
													void fetch(`/api/rooms/${encodeURIComponent(roomId)}/extras`, {
														method: "POST",
														headers: { "Content-Type": "application/json" },
														body: JSON.stringify({ kind: "toggle_shopping", itemId: item.id }),
													})
														.then((r) => r.json())
														.then((raw) => {
															const next = raw as SanitizedRoomView;
															if (next.room) setView(next);
														})
												}
												className={item.completed ? "line-through text-[var(--text-muted)]" : ""}
											>
												{item.name}
											</button>
										</li>
									))}
								</ul>
							</div>
						</section>
					</div>
				) : null}
			</div>

			<Container
				open={expOpen}
				onClose={closeExpModal}
				title="Add shared Room expense"
				description={`Currency: ${cur} · Balanced across selected participants in exact minor units.`}
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void handleCreateExpense();
					}}
					className="flex flex-col gap-3"
				>
					<TextField
						label="Description"
						value={expTitle}
						onChange={(e) => setExpTitle(e.target.value)}
						placeholder="Groceries, Electricity, Dinner"
					/>
					<AmountField
						label="Total amount"
						currencySymbol={CURRENCY_SYMBOL_MAP[cur]}
						value={expAmount}
						onChange={(e) => setExpAmount(e.target.value)}
						placeholder="1200"
					/>
					<div className="flex flex-col gap-2">
						<div>
							<label htmlFor={expCatId} className="font-primary text-xs font-semibold uppercase">
								Category
							</label>
							<select
								id={expCatId}
								value={expCategory}
								onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
								className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
							>
								{EXPENSE_CATEGORIES.map((c) => (
									<option key={c.id} value={c.id}>
										{c.label}
									</option>
								))}
							</select>
						</div>
						{showExpDateEditor ? (
							<div className="flex flex-col gap-1">
								<DateInput
									label="Date"
									value={expDate}
									onChange={(e) => setExpDate(e.target.value)}
								/>
								<div className="flex justify-end">
									<button
										type="button"
										onClick={() => {
											setExpDate(todayDate);
											setShowExpDateEditor(false);
										}}
										className="ss-focus font-primary text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
									>
										Reset to today ({todayDate})
									</button>
								</div>
							</div>
						) : (
							<div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs">
								<span className="text-[var(--text-muted)]">
									Date:{" "}
									<strong className="font-semibold text-[var(--text)]">
										{expDate === todayDate ? "Today" : expDate}
									</strong>
								</span>
								<button
									type="button"
									onClick={() => setShowExpDateEditor(true)}
									className="ss-focus font-primary font-semibold text-[var(--text)] underline-offset-2 hover:underline"
								>
									Change date
								</button>
							</div>
						)}
					</div>
					<div className="grid grid-cols-2 gap-2">
						<div>
							<label
								htmlFor={expPayerFieldId}
								className="font-primary text-xs font-semibold uppercase"
							>
								Paid by
							</label>
							<select
								id={expPayerFieldId}
								value={expPayerId}
								onChange={(e) => setExpPayerId(e.target.value)}
								className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
							>
								{activeMembers.map((m) => (
									<option key={m.userId} value={m.userId}>
										{m.userId === myUserId ? `${m.displayLabel} (You)` : m.displayLabel}
									</option>
								))}
							</select>
						</div>
						<div>
							<label htmlFor={expMethodId} className="font-primary text-xs font-semibold uppercase">
								Split method
							</label>
							<select
								id={expMethodId}
								value={expSplitMethod}
								onChange={(e) => setExpSplitMethod(e.target.value as RoomSplitMethod)}
								className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
							>
								{ROOM_SPLIT_METHODS.map((m) => (
									<option key={m} value={m}>
										{m}
									</option>
								))}
							</select>
						</div>
					</div>
					<div className="flex flex-col gap-1.5">
						<span className="font-primary text-xs font-semibold uppercase">Participants</span>
						{activeMembers.map((m) => (
							<div
								key={m.userId}
								className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs"
							>
								<label className="flex items-center gap-2">
									<input
										type="checkbox"
										checked={Boolean(selectedParticipants[m.userId])}
										onChange={(e) =>
											setSelectedParticipants((p) => ({ ...p, [m.userId]: e.target.checked }))
										}
										className="h-4 w-4 accent-[var(--accent)]"
									/>
									<span>{m.userId === myUserId ? `${m.displayLabel} (You)` : m.displayLabel}</span>
								</label>
								{expSplitMethod !== "equal" && selectedParticipants[m.userId] ? (
									<input
										type="text"
										inputMode="decimal"
										value={splitValues[m.userId] ?? ""}
										onChange={(e) => setSplitValues((p) => ({ ...p, [m.userId]: e.target.value }))}
										placeholder={
											expSplitMethod === "exact"
												? "Amount"
												: expSplitMethod === "percentage"
													? "%"
													: "Ratio"
										}
										className="tabular-nums w-20 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-xs"
									/>
								) : null}
							</div>
						))}
					</div>
					{actionErr ? <ErrorState title="Check expense" description={actionErr} /> : null}
					<div className="flex justify-end gap-2 pt-2">
						<SecondaryButton size="sm" onClick={closeExpModal} disabled={busy}>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={busy}>
							{busy ? "Saving..." : "Save shared expense"}
						</PrimaryButton>
					</div>
				</form>
			</Container>

			<Container
				open={settleOpen}
				onClose={closeSettleModal}
				title="Settle Differently proposal"
				description="Propose cash, UPI, or a non-cash purchase/gift repayment. Creditor confirmation is required before reducing debt."
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void handleProposeSettlement();
					}}
					className="flex flex-col gap-3"
				>
					<div>
						<label
							htmlFor={settleCreditorId}
							className="font-primary text-xs font-semibold uppercase"
						>
							Creditor
						</label>
						<select
							id={settleCreditorId}
							value={creditorId}
							onChange={(e) => setCreditorId(e.target.value)}
							className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
						>
							<option value="">Select member...</option>
							{activeMembers
								.filter((m) => m.userId !== myUserId)
								.map((m) => (
									<option key={m.userId} value={m.userId}>
										{m.displayLabel}
									</option>
								))}
						</select>
					</div>
					<div>
						<label htmlFor={settleTypeId} className="font-primary text-xs font-semibold uppercase">
							Settlement method
						</label>
						<select
							id={settleTypeId}
							value={settleType}
							onChange={(e) => setSettleType(e.target.value as SettlementType)}
							className="ss-focus mt-1 min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
						>
							{SETTLEMENT_TYPES.map((t) => (
								<option key={t} value={t}>
									{settlementTypeLabel(t)}
								</option>
							))}
						</select>
					</div>
					<TextField
						label="Item / settlement description"
						value={itemDesc}
						onChange={(e) => setItemDesc(e.target.value)}
						placeholder="Buy kitchen groceries, Electric kettle, UPI transfer"
					/>
					<div className="grid grid-cols-2 gap-2">
						<AmountField
							label="Agreed value"
							currencySymbol={CURRENCY_SYMBOL_MAP[cur]}
							value={settleValue}
							onChange={(e) => setSettleValue(e.target.value)}
							placeholder="250"
						/>
						<AmountField
							label="Cash part (opt)"
							currencySymbol={CURRENCY_SYMBOL_MAP[cur]}
							value={cashPart}
							onChange={(e) => setCashPart(e.target.value)}
							placeholder="0"
						/>
					</div>
					<TextField
						label="Reference link (optional)"
						value={itemUrl}
						onChange={(e) => setItemUrl(e.target.value)}
						placeholder="https://..."
					/>
					<TextField
						label="Notes (optional)"
						value={settleNotes}
						onChange={(e) => setSettleNotes(e.target.value)}
						placeholder="Deliver by Sunday evening"
					/>
					{actionErr ? <ErrorState title="Invalid proposal" description={actionErr} /> : null}
					<div className="flex justify-end gap-2 pt-2">
						<SecondaryButton size="sm" onClick={closeSettleModal} disabled={busy}>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={busy}>
							{busy ? "Sending..." : "Send proposal"}
						</PrimaryButton>
					</div>
				</form>
			</Container>
		</>
	);
}

export function MobileRoomDetailView({ roomId }: { roomId: string }) {
	return (
		<MobileAppShell>
			<RoomDetailContent roomId={roomId} isDesktop={false} />
		</MobileAppShell>
	);
}

export function DesktopRoomDetailView({ roomId }: { roomId: string }) {
	return (
		<DesktopAppShell>
			<RoomDetailContent roomId={roomId} isDesktop />
		</DesktopAppShell>
	);
}
