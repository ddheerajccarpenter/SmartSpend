"use client";

import {
	faArrowRight,
	faBell,
	faCheck,
	faKey,
	faPlus,
	faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { useIsViewportActive } from "@/components/DeviceViewportSwitch";
import { DesktopAppShell } from "@/components/desktop/DesktopAppShell";
import { MobileAppShell } from "@/components/mobile/MobileAppShell";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, TextField } from "@/components/ui/Inputs";
import { BottomSheet, Modal } from "@/components/ui/Modal";
import {
	EmptyState,
	ErrorState,
	LoadingSkeleton,
	SectionHeader,
	StatusPill,
} from "@/components/ui/States";
import { pushToast } from "@/components/ui/Toast";
import { useFinance } from "@/lib/finance/client-context";
import {
	CURRENCY_SYMBOL_MAP,
	DISPLAY_CURRENCIES,
	type DisplayCurrency,
} from "@/lib/finance/preferences";
import { formatPaise, parseRupeesToPaise } from "@/lib/finance/money";
import type { RoomSummaryCard } from "@/lib/rooms/store";
import {
	ROOM_SPLIT_METHODS,
	ROOM_TYPES,
	type RoomNotificationRecord,
	type RoomSplitMethod,
	type RoomType,
} from "@/lib/rooms/types";

function fmtRoomMoney(minor: number, currency: DisplayCurrency): string {
	if (currency === "INR") return formatPaise(minor, "INR");
	const sym = CURRENCY_SYMBOL_MAP[currency] ?? currency;
	const sign = minor < 0 ? "-" : "";
	return `${sign}${sym}${(Math.abs(minor) / 100).toFixed(2)}`;
}

function RoomsLandingContent({ isDesktop }: { isDesktop: boolean }) {
	const router = useRouter();
	const viewportActive = useIsViewportActive();
	const { summary, preferences } = useFinance();
	const defaultCurrency: DisplayCurrency =
		preferences.displayCurrency ?? summary?.profile.currency ?? "INR";

	const [rooms, setRooms] = useState<RoomSummaryCard[]>([]);
	const [notifications, setNotifications] = useState<RoomNotificationRecord[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const [createOpen, setCreateOpen] = useState(false);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [roomType, setRoomType] = useState<RoomType>("Flat");
	const [currencyCode, setCurrencyCode] = useState<DisplayCurrency>(defaultCurrency);
	const [showCurrencyPicker, setShowCurrencyPicker] = useState(false);
	const [budgetDraft, setBudgetDraft] = useState("");
	const [splitMethod, setSplitMethod] = useState<RoomSplitMethod>("equal");
	const [requireApproval, setRequireApproval] = useState(true);
	const [createBusy, setCreateBusy] = useState(false);
	const [createErr, setCreateErr] = useState<string | null>(null);

	const [joinOpen, setJoinOpen] = useState(false);
	const [inviteInput, setInviteInput] = useState("");
	const [joinPreview, setJoinPreview] = useState<{
		roomId: string;
		roomName: string;
		roomType: RoomType;
		currencyCode: DisplayCurrency;
		memberCount: number;
		alreadyMember: boolean;
	} | null>(null);
	const [joinBusy, setJoinBusy] = useState(false);
	const [joinErr, setJoinErr] = useState<string | null>(null);

	const typeId = useId();
	const curId = useId();
	const splitId = useId();
	const approvalId = useId();

	const loadRooms = useCallback(async () => {
		setError(null);
		try {
			const res = await fetch("/api/rooms", { method: "GET", cache: "no-store" });
			const data = (await res.json().catch(() => ({}))) as {
				error?: string;
				rooms?: RoomSummaryCard[];
				notifications?: RoomNotificationRecord[];
			};
			if (!res.ok) throw new Error(data.error || "Unable to load Rooms.");
			setRooms(data.rooms ?? []);
			setNotifications(data.notifications ?? []);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Unable to load Rooms.");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		if (!createOpen) {
			setCurrencyCode(defaultCurrency);
			setShowCurrencyPicker(false);
		}
	}, [defaultCurrency, createOpen]);

	useEffect(() => {
		if (!viewportActive) return;
		void loadRooms();
		if (typeof window !== "undefined") {
			const params = new URLSearchParams(window.location.search);
			const invite = params.get("invite");
			if (invite) {
				setInviteInput(invite);
				setJoinOpen(true);
			}
		}
	}, [loadRooms, viewportActive]);

	const handleCreateRoom = async () => {
		setCreateErr(null);
		if (!name.trim()) {
			setCreateErr("Enter a Room name.");
			return;
		}
		let monthlyBudgetMinor: number | null = null;
		if (budgetDraft.trim()) {
			const parsed = parseRupeesToPaise(budgetDraft, { allowZero: true });
			if (parsed === null) {
				setCreateErr("Enter a valid monthly shared budget.");
				return;
			}
			monthlyBudgetMinor = parsed;
		}
		setCreateBusy(true);
		try {
			const res = await fetch("/api/rooms", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					name: name.trim(),
					description: description.trim(),
					roomType,
					currencyCode,
					monthlyBudgetMinor,
					defaultSplitMethod: splitMethod,
					requireParticipantApproval: requireApproval,
				}),
			});
			const data = (await res.json().catch(() => ({}))) as {
				error?: string;
				room?: { id: string };
			};
			if (!res.ok || !data.room?.id) {
				throw new Error(data.error || "Unable to create Room.");
			}
			const createdTitle = name.trim();
			setCreateOpen(false);
			setName("");
			setDescription("");
			setBudgetDraft("");
			setShowCurrencyPicker(false);
			pushToast({
				title: "Room created successfully",
				detail: createdTitle,
				tone: "success",
			});
			router.push(`/rooms/${data.room.id}`);
		} catch (err) {
			setCreateErr(err instanceof Error ? err.message : "Unable to create Room.");
		} finally {
			setCreateBusy(false);
		}
	};

	const handleInviteAction = async (action: "preview" | "accept") => {
		setJoinErr(null);
		if (!inviteInput.trim()) {
			setJoinErr("Paste an invite link or code.");
			return;
		}
		setJoinBusy(true);
		try {
			const res = await fetch("/api/rooms/join", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ code: inviteInput.trim(), action }),
			});
			const data = (await res.json().catch(() => ({}))) as {
				error?: string;
				joined?: boolean;
				preview?: typeof joinPreview;
			};
			if (!res.ok) throw new Error(data.error || "Unable to verify invite.");
			if (action === "preview" && data.preview) {
				setJoinPreview(data.preview);
				return;
			}
			if (data.preview?.roomId) {
				const joinedName = data.preview.roomName;
				setJoinOpen(false);
				setInviteInput("");
				setJoinPreview(null);
				pushToast({
					title: "Joined Room successfully",
					detail: joinedName,
					tone: "success",
				});
				router.push(`/rooms/${data.preview.roomId}`);
			}
		} catch (err) {
			setJoinErr(err instanceof Error ? err.message : "Invalid invitation.");
		} finally {
			setJoinBusy(false);
		}
	};

	const markAllRead = async () => {
		await fetch("/api/rooms", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ markNotificationsRead: true }),
		}).catch(() => undefined);
		pushToast({ title: "Notifications cleared", tone: "info" });
		void loadRooms();
	};

	const closeCreate = useCallback(() => {
		if (!createBusy) setCreateOpen(false);
	}, [createBusy]);

	const closeJoin = useCallback(() => {
		if (!joinBusy) setJoinOpen(false);
	}, [joinBusy]);

	const Container = isDesktop ? Modal : BottomSheet;
	const unreadCount = notifications.filter((n) => !n.readAt).length;

	return (
		<>
			<div className="flex flex-col gap-5">
				<div className="border-b border-[var(--border)] pb-4">
					<SectionHeader
						title="Rooms"
						subtitle="Shared expense ledgers, split approvals, and Settle Differently agreements. Isolated per Room and separate from your personal budget."
						action={
							<div className="flex flex-wrap items-center gap-2">
								<SecondaryButton
									size="sm"
									onClick={() => {
										setJoinErr(null);
										setJoinPreview(null);
										setJoinOpen(true);
									}}
								>
									<FontAwesomeIcon icon={faKey} className="text-xs" />
									<span>Join Room</span>
								</SecondaryButton>
								<PrimaryButton
									size="sm"
									onClick={() => {
										setCreateErr(null);
										setCreateOpen(true);
									}}
								>
									<FontAwesomeIcon icon={faPlus} className="text-xs" />
									<span>Create Room</span>
								</PrimaryButton>
							</div>
						}
					/>
				</div>

				{error ? (
					<ErrorState
						title="Unable to load Rooms"
						description={error}
						action={
							<SecondaryButton size="sm" onClick={() => void loadRooms()}>
								Retry
							</SecondaryButton>
						}
					/>
				) : null}

				{loading ? (
					<LoadingSkeleton rows={3} label="Loading Rooms" />
				) : rooms.length === 0 ? (
					<EmptyState
						icon={faUsers}
						title="No shared Rooms yet"
						description="Create a private Room for flatmates, friends, family, or trips—or join one with an invitation code."
						action={
							<div className="flex flex-wrap justify-center gap-2">
								<PrimaryButton size="sm" onClick={() => setCreateOpen(true)}>
									Create Room
								</PrimaryButton>
								<SecondaryButton size="sm" onClick={() => setJoinOpen(true)}>
									Join with code
								</SecondaryButton>
							</div>
						}
					/>
				) : (
					<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
						{rooms.map((room) => (
							<Link
								key={room.id}
								href={`/rooms/${room.id}`}
								className="ss-pressable ss-focus ss-surface flex flex-col justify-between gap-3 rounded-3xl p-4 sm:p-5"
							>
								<div className="flex items-start justify-between gap-3">
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2">
											<h2 className="font-display truncate text-lg font-bold text-[var(--text)]">
												{room.name}
											</h2>
											<StatusPill>{room.roomType}</StatusPill>
											{room.archivedAt ? <StatusPill tone="warning">Archived</StatusPill> : null}
										</div>
										<p className="mt-1 text-xs text-[var(--text-muted)]">
											{room.memberCount} member(s) · {room.currencyCode} · Role: {room.myRole}
										</p>
									</div>
									<span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text)]">
										<FontAwesomeIcon icon={faArrowRight} />
									</span>
								</div>

								<div className="grid grid-cols-3 gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
									<div>
										<span className="block text-[10px] uppercase text-[var(--text-muted)]">
											Owed to you
										</span>
										<strong className="tabular-nums text-[var(--positive)]">
											{fmtRoomMoney(room.owedToMeMinor, room.currencyCode)}
										</strong>
									</div>
									<div>
										<span className="block text-[10px] uppercase text-[var(--text-muted)]">
											You owe
										</span>
										<strong className="tabular-nums text-[var(--danger)]">
											{fmtRoomMoney(room.iOweMinor, room.currencyCode)}
										</strong>
									</div>
									<div>
										<span className="block text-[10px] uppercase text-[var(--text-muted)]">
											Pending
										</span>
										<strong className="tabular-nums text-[var(--text)]">
											{room.pendingRequestsCount}
										</strong>
									</div>
								</div>
							</Link>
						))}
					</div>
				)}

				{notifications.length > 0 ? (
					<section className="ss-surface rounded-3xl p-4 sm:p-5">
						<div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
							<div className="flex items-center gap-2">
								<FontAwesomeIcon icon={faBell} className="text-xs text-[var(--text-muted)]" />
								<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
									Room notifications ({unreadCount} unread)
								</h2>
							</div>
							{unreadCount > 0 ? (
								<SecondaryButton size="sm" onClick={() => void markAllRead()}>
									<FontAwesomeIcon icon={faCheck} className="text-xs" />
									<span>Mark read</span>
								</SecondaryButton>
							) : null}
						</div>
						<ul className="mt-3 flex flex-col gap-2">
							{notifications.slice(0, 6).map((n) => (
								<li key={n.id}>
									<Link
										href={`/rooms/${n.roomId}`}
										className={`ss-pressable ss-focus block rounded-2xl border px-3.5 py-2.5 text-xs ${
											n.readAt
												? "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]"
												: "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--text)]"
										}`}
									>
										<div className="flex items-start justify-between gap-2">
											<p className="min-w-0 break-words">
												<span className="font-primary font-semibold">{n.roomName}: </span>
												<span>{n.message}</span>
											</p>
											{!n.readAt ? (
												<span
													aria-label="Unread"
													className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]"
												/>
											) : null}
										</div>
									</Link>
								</li>
							))}
						</ul>
					</section>
				) : null}
			</div>

			<Container
				open={createOpen}
				onClose={closeCreate}
				title="Create shared Room"
				description="Private shared ledger with separate accounting from your personal budget."
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void handleCreateRoom();
					}}
					className="flex flex-col gap-3"
				>
					<TextField
						label="Room name"
						placeholder="Bhopal Flat, Goa Trip..."
						value={name}
						disabled={createBusy}
						onChange={(e) => setName(e.target.value)}
						maxLength={100}
					/>
					<TextField
						label="Description (optional)"
						placeholder="Rent, groceries, and shared utilities"
						value={description}
						disabled={createBusy}
						onChange={(e) => setDescription(e.target.value)}
						maxLength={300}
					/>
					<div className="flex flex-col gap-2.5">
						<div className="flex flex-col gap-1">
							<label htmlFor={typeId} className="font-primary text-xs font-semibold uppercase">
								Room type
							</label>
							<select
								id={typeId}
								value={roomType}
								onChange={(e) => setRoomType(e.target.value as RoomType)}
								className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
							>
								{ROOM_TYPES.map((t) => (
									<option key={t} value={t}>
										{t}
									</option>
								))}
							</select>
						</div>
						{showCurrencyPicker ? (
							<div className="flex flex-col gap-1">
								<div className="flex items-center justify-between">
									<label htmlFor={curId} className="font-primary text-xs font-semibold uppercase">
										Room currency
									</label>
									<button
										type="button"
										onClick={() => {
											setCurrencyCode(defaultCurrency);
											setShowCurrencyPicker(false);
										}}
										className="ss-focus font-primary text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
									>
										Use default ({defaultCurrency})
									</button>
								</div>
								<select
									id={curId}
									value={currencyCode}
									onChange={(e) => setCurrencyCode(e.target.value as DisplayCurrency)}
									className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
								>
									{DISPLAY_CURRENCIES.map((c) => (
										<option key={c} value={c}>
											{c}
										</option>
									))}
								</select>
							</div>
						) : (
							<div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs">
								<span className="text-[var(--text-muted)]">
									Currency:{" "}
									<strong className="font-semibold text-[var(--text)]">{currencyCode}</strong>{" "}
									(default)
								</span>
								<button
									type="button"
									onClick={() => setShowCurrencyPicker(true)}
									className="ss-focus font-primary font-semibold text-[var(--text)] underline-offset-2 hover:underline"
								>
									Change
								</button>
							</div>
						)}
					</div>
					<div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
						<AmountField
							label="Monthly shared cap (opt)"
							currencySymbol={CURRENCY_SYMBOL_MAP[currencyCode]}
							value={budgetDraft}
							onChange={(e) => setBudgetDraft(e.target.value)}
							placeholder="12000"
						/>
						<div className="flex flex-col gap-1">
							<label htmlFor={splitId} className="font-primary text-xs font-semibold uppercase">
								Default split
							</label>
							<select
								id={splitId}
								value={splitMethod}
								onChange={(e) => setSplitMethod(e.target.value as RoomSplitMethod)}
								className="ss-focus min-h-12 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs"
							>
								{ROOM_SPLIT_METHODS.map((m) => (
									<option key={m} value={m}>
										{m}
									</option>
								))}
							</select>
						</div>
					</div>
					<label
						htmlFor={approvalId}
						className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs"
					>
						<span>Require participant confirmation before splits affect confirmed balances</span>
						<input
							id={approvalId}
							type="checkbox"
							checked={requireApproval}
							onChange={(e) => setRequireApproval(e.target.checked)}
							className="h-4 w-4 accent-[var(--accent)]"
						/>
					</label>
					{createErr ? <ErrorState title="Could not create Room" description={createErr} /> : null}
					<div className="flex justify-end gap-2 pt-2">
						<SecondaryButton size="sm" onClick={closeCreate} disabled={createBusy}>
							Cancel
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={createBusy}>
							{createBusy ? "Creating..." : "Create Room"}
						</PrimaryButton>
					</div>
				</form>
			</Container>

			<Container
				open={joinOpen}
				onClose={closeJoin}
				title="Join a shared Room"
				description="Enter a secure invitation link or code shared by a Room Owner or Admin."
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void handleInviteAction(joinPreview ? "accept" : "preview");
					}}
					className="flex flex-col gap-3"
				>
					<TextField
						label="Invite link or code"
						placeholder="rm_... or https://..."
						value={inviteInput}
						disabled={joinBusy}
						onChange={(e) => {
							setInviteInput(e.target.value);
							setJoinPreview(null);
						}}
					/>
					{joinPreview ? (
						<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3 text-xs">
							<p className="font-primary font-bold text-[var(--text)]">{joinPreview.roomName}</p>
							<p className="mt-1 text-[var(--text-muted)]">
								{joinPreview.roomType} · {joinPreview.memberCount} member(s) ·{" "}
								{joinPreview.currencyCode}
							</p>
						</div>
					) : null}
					{joinErr ? <ErrorState title="Invitation error" description={joinErr} /> : null}
					<div className="flex justify-end gap-2 pt-2">
						<SecondaryButton size="sm" onClick={closeJoin} disabled={joinBusy}>
							Cancel
						</SecondaryButton>
						{!joinPreview ? (
							<SecondaryButton
								size="sm"
								disabled={joinBusy || !inviteInput.trim()}
								onClick={() => void handleInviteAction("preview")}
							>
								Verify invite
							</SecondaryButton>
						) : null}
						<PrimaryButton type="submit" size="sm" disabled={joinBusy || !inviteInput.trim()}>
							{joinBusy ? "Joining..." : "Accept & Join"}
						</PrimaryButton>
					</div>
				</form>
			</Container>
		</>
	);
}

export function MobileRoomsView() {
	return (
		<MobileAppShell>
			<RoomsLandingContent isDesktop={false} />
		</MobileAppShell>
	);
}

export function DesktopRoomsView() {
	return (
		<DesktopAppShell>
			<RoomsLandingContent isDesktop />
		</DesktopAppShell>
	);
}
