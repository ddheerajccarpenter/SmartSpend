import { env as workerEnv } from "cloudflare:workers";
import type { ExpenseCategory } from "@/lib/finance/categories";
import { sanitizeRedirectPath } from "@/lib/finance/schemas";
import {
	calculateExpenseShares,
	canTransitionSettlementStatus,
	computeRoomLedgerSummary,
	deriveExpenseStatusFromShares,
	type RoomLedgerSummary,
	type SplitInputParticipant,
	validateExpensePayers,
} from "./accounting";
import type {
	RoomActivityRecord,
	RoomExpensePayer,
	RoomExpenseRecord,
	RoomInvitationRecord,
	RoomMemberRecord,
	RoomNotificationRecord,
	RoomRecord,
	RoomRecurringRule,
	RoomRole,
	RoomSettlementOffer,
	RoomShoppingItem,
	RoomSplitMethod,
	RoomType,
	SettlementType,
} from "./types";
import type { DisplayCurrency } from "@/lib/finance/preferences";

export class RoomError extends Error {
	readonly status: number;

	constructor(message: string, status: number) {
		super(message);
		this.name = "RoomError";
		this.status = status;
	}
}

type KvLike = {
	get: (key: string, type?: "text" | "json") => Promise<unknown>;
	put: (key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>;
	delete: (key: string) => Promise<void>;
};

function getKv(): KvLike | null {
	try {
		const record = workerEnv as unknown as Record<string, unknown> | undefined;
		const kv = record?.SMARTSPEND_STATE as KvLike | undefined;
		return kv && typeof kv.get === "function" && typeof kv.put === "function" ? kv : null;
	} catch {
		return null;
	}
}

const localRoomStore = new Map<string, string>();

async function readJson<T>(key: string): Promise<T | null> {
	const kv = getKv();
	if (kv) {
		const val = await kv.get(key, "json");
		return (val as T | null) ?? null;
	}
	const raw = localRoomStore.get(key);
	if (!raw) return null;
	try {
		return JSON.parse(raw) as T;
	} catch {
		return null;
	}
}

async function writeJson(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
	const encoded = JSON.stringify(value);
	const kv = getKv();
	if (kv) {
		await kv.put(key, encoded, ttlSeconds ? { expirationTtl: ttlSeconds } : undefined);
		return;
	}
	localRoomStore.set(key, encoded);
}

async function deleteKey(key: string): Promise<void> {
	const kv = getKv();
	if (kv) {
		await kv.delete(key);
		return;
	}
	localRoomStore.delete(key);
}

export function resetRoomStoreFallbackForTests(): void {
	localRoomStore.clear();
}

function roomDataKey(roomId: string): string {
	return `room:v1:data:${roomId}`;
}
function userRoomsKey(userId: string): string {
	return `room:v1:user_rooms:${userId}`;
}
function inviteDigestKey(digest: string): string {
	return `room:v1:invite:${digest}`;
}
function notificationsKey(userId: string): string {
	return `room:v1:notif:${userId}`;
}

export async function digestInviteSecret(secret: string): Promise<string> {
	const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret.trim()));
	return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSecureInviteSecret(): string {
	const bytes = new Uint8Array(18);
	crypto.getRandomValues(bytes);
	const code = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
	return `rm_${code}`;
}

function assertActiveMember(room: RoomRecord, userId: string): RoomMemberRecord {
	const member = room.members.find((m) => m.userId === userId && m.status === "active");
	if (!member) {
		throw new RoomError("Room not found or access denied.", 403);
	}
	return member;
}

function assertRole(room: RoomRecord, userId: string, roles: RoomRole[]): RoomMemberRecord {
	const member = assertActiveMember(room, userId);
	if (!roles.includes(member.role)) {
		throw new RoomError("You do not have permission for this Room action.", 403);
	}
	return member;
}

async function getUserRoomIds(userId: string): Promise<string[]> {
	const list = await readJson<string[]>(userRoomsKey(userId));
	return Array.isArray(list) ? list : [];
}

async function addUserRoomIndex(userId: string, roomId: string): Promise<void> {
	const ids = await getUserRoomIds(userId);
	if (!ids.includes(roomId)) {
		await writeJson(userRoomsKey(userId), [roomId, ...ids]);
	}
}

async function removeUserRoomIndex(userId: string, roomId: string): Promise<void> {
	const ids = await getUserRoomIds(userId);
	await writeJson(
		userRoomsKey(userId),
		ids.filter((id) => id !== roomId),
	);
}

async function pushNotification(
	userId: string,
	room: { id: string; name: string },
	kind: string,
	message: string,
): Promise<void> {
	const existing = (await readJson<RoomNotificationRecord[]>(notificationsKey(userId))) ?? [];
	const entry: RoomNotificationRecord = {
		id: crypto.randomUUID(),
		userId,
		roomId: room.id,
		roomName: room.name,
		kind,
		message: message.slice(0, 240),
		readAt: null,
		createdAt: new Date().toISOString(),
	};
	await writeJson(notificationsKey(userId), [entry, ...existing].slice(0, 40));
}

async function notifyRoomMembers(
	room: RoomRecord,
	excludeUserId: string | null,
	kind: string,
	message: string,
): Promise<void> {
	const targets = room.members.filter(
		(m) => m.status === "active" && (!excludeUserId || m.userId !== excludeUserId),
	);
	await Promise.all(
		targets.map((m) => pushNotification(m.userId, { id: room.id, name: room.name }, kind, message)),
	);
}

function appendActivity(
	room: RoomRecord,
	actorUserId: string,
	actorLabel: string,
	activityType: string,
	summary: string,
): void {
	const record: RoomActivityRecord = {
		id: crypto.randomUUID(),
		roomId: room.id,
		actorUserId,
		actorLabel,
		activityType,
		summary: summary.slice(0, 240),
		createdAt: new Date().toISOString(),
	};
	room.activity = [record, ...room.activity].slice(0, 100);
	room.updatedAt = record.createdAt;
}

export async function getUserNotifications(userId: string): Promise<RoomNotificationRecord[]> {
	const list = await readJson<RoomNotificationRecord[]>(notificationsKey(userId));
	return Array.isArray(list) ? list : [];
}

export async function markUserNotificationsRead(userId: string): Promise<RoomNotificationRecord[]> {
	const list = await getUserNotifications(userId);
	const now = new Date().toISOString();
	const updated = list.map((n) => (n.readAt ? n : { ...n, readAt: now }));
	await writeJson(notificationsKey(userId), updated);
	return updated;
}

export type RoomSummaryCard = {
	id: string;
	name: string;
	description: string;
	roomType: RoomType;
	currencyCode: DisplayCurrency;
	monthlyBudgetMinor: number | null;
	memberCount: number;
	myRole: RoomRole;
	myNetBalanceMinor: number;
	owedToMeMinor: number;
	iOweMinor: number;
	totalRoomSpendMinor: number;
	pendingRequestsCount: number;
	archivedAt: string | null;
	updatedAt: string;
};

export async function listRoomsForUser(userId: string): Promise<{
	rooms: RoomSummaryCard[];
	notifications: RoomNotificationRecord[];
	totalOwedToMeMinor: number;
	totalIOweMinor: number;
}> {
	const ids = await getUserRoomIds(userId);
	const [roomDocs, notifications] = await Promise.all([
		Promise.all(ids.map((id) => readJson<RoomRecord>(roomDataKey(id)))),
		getUserNotifications(userId),
	]);

	const cards: RoomSummaryCard[] = [];
	let totalOwedToMeMinor = 0;
	let totalIOweMinor = 0;

	for (const room of roomDocs) {
		if (!room) continue;
		const membership = room.members.find((m) => m.userId === userId && m.status === "active");
		if (!membership) continue;
		const ledger = computeRoomLedgerSummary(room);
		const myBal = ledger.balances.find((b) => b.userId === userId)?.netBalanceMinor ?? 0;
		const owedToMe = myBal > 0 ? myBal : 0;
		const iOwe = myBal < 0 ? -myBal : 0;
		totalOwedToMeMinor += owedToMe;
		totalIOweMinor += iOwe;

		const myPendingExpenses = room.expenses.filter(
			(e) =>
				e.status === "pending" &&
				e.shares.some((s) => s.participantUserId === userId && s.status === "pending"),
		).length;
		const myPendingOffers = room.settlements.filter(
			(o) =>
				(o.creditorUserId === userId && (o.status === "proposed" || o.status === "submitted")) ||
				(o.debtorUserId === userId && o.status === "accepted"),
		).length;

		cards.push({
			id: room.id,
			name: room.name,
			description: room.description,
			roomType: room.roomType,
			currencyCode: room.currencyCode,
			monthlyBudgetMinor: room.monthlyBudgetMinor,
			memberCount: room.members.filter((m) => m.status === "active").length,
			myRole: membership.role,
			myNetBalanceMinor: myBal,
			owedToMeMinor: owedToMe,
			iOweMinor: iOwe,
			totalRoomSpendMinor: ledger.totalRoomSpendMinor,
			pendingRequestsCount: myPendingExpenses + myPendingOffers,
			archivedAt: room.archivedAt,
			updatedAt: room.updatedAt,
		});
	}

	return {
		rooms: cards,
		notifications,
		totalOwedToMeMinor,
		totalIOweMinor,
	};
}

export async function createRoom(params: {
	ownerUserId: string;
	ownerLabel: string;
	name: string;
	description?: string;
	roomType: RoomType;
	currencyCode: DisplayCurrency;
	monthlyBudgetMinor?: number | null;
	defaultSplitMethod: RoomSplitMethod;
	requireParticipantApproval: boolean;
}): Promise<RoomRecord> {
	const now = new Date().toISOString();
	const id = crypto.randomUUID();
	const room: RoomRecord = {
		id,
		name: params.name.trim(),
		description: (params.description ?? "").trim(),
		ownerUserId: params.ownerUserId,
		roomType: params.roomType,
		currencyCode: params.currencyCode,
		monthlyBudgetMinor: params.monthlyBudgetMinor ?? null,
		defaultSplitMethod: params.defaultSplitMethod,
		requireParticipantApproval: params.requireParticipantApproval,
		archivedAt: null,
		createdAt: now,
		updatedAt: now,
		members: [
			{
				userId: params.ownerUserId,
				displayLabel: params.ownerLabel.trim() || "Owner",
				role: "owner",
				status: "active",
				autoAcceptExpenses: false,
				joinedAt: now,
				leftAt: null,
			},
		],
		invitations: [],
		expenses: [],
		settlements: [],
		activity: [
			{
				id: crypto.randomUUID(),
				roomId: id,
				actorUserId: params.ownerUserId,
				actorLabel: params.ownerLabel.trim() || "Owner",
				activityType: "room_created",
				summary: `Created room "${params.name.trim()}" (${params.currencyCode})`,
				createdAt: now,
			},
		],
		recurring: [],
		shoppingList: [],
	};

	await writeJson(roomDataKey(id), room);
	await addUserRoomIndex(params.ownerUserId, id);
	return room;
}

export type SanitizedRoomView = {
	room: Omit<RoomRecord, "invitations"> & {
		invitations: Array<Omit<RoomInvitationRecord, "tokenDigest">>;
	};
	ledger: RoomLedgerSummary;
	myRole: RoomRole;
	myMember: RoomMemberRecord;
};

function sanitizeRoomForMember(room: RoomRecord, userId: string): SanitizedRoomView {
	const member = assertActiveMember(room, userId);
	const canSeeInvites = member.role === "owner" || member.role === "admin";
	return {
		room: {
			...room,
			invitations: canSeeInvites
				? room.invitations.map(({ tokenDigest: _digest, ...safe }) => safe)
				: [],
		},
		ledger: computeRoomLedgerSummary(room),
		myRole: member.role,
		myMember: member,
	};
}

export async function getAuthorizedRoom(
	roomId: string,
	userId: string,
): Promise<SanitizedRoomView> {
	const room = await readJson<RoomRecord>(roomDataKey(roomId));
	if (!room) {
		throw new RoomError("Room not found or access denied.", 404);
	}
	return sanitizeRoomForMember(room, userId);
}

export async function updateRoomSettings(params: {
	roomId: string;
	actorUserId: string;
	name?: string;
	description?: string;
	monthlyBudgetMinor?: number | null;
	defaultSplitMethod?: RoomSplitMethod;
	requireParticipantApproval?: boolean;
	archive?: boolean;
	transferOwnershipToUserId?: string;
	autoAcceptForSelf?: boolean;
}): Promise<SanitizedRoomView> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const member = assertActiveMember(room, params.actorUserId);

	if (params.autoAcceptForSelf !== undefined) {
		member.autoAcceptExpenses = params.autoAcceptForSelf;
		appendActivity(
			room,
			params.actorUserId,
			member.displayLabel,
			"member_preference",
			`${member.displayLabel} ${params.autoAcceptForSelf ? "enabled" : "disabled"} auto-accept for Room splits`,
		);
		await writeJson(roomDataKey(room.id), room);
		return sanitizeRoomForMember(room, params.actorUserId);
	}

	assertRole(room, params.actorUserId, ["owner", "admin"]);

	if (params.transferOwnershipToUserId) {
		assertRole(room, params.actorUserId, ["owner"]);
		const target = room.members.find(
			(m) => m.userId === params.transferOwnershipToUserId && m.status === "active",
		);
		if (!target || target.userId === member.userId) {
			throw new RoomError("Choose another active member to transfer ownership.", 400);
		}
		member.role = "admin";
		target.role = "owner";
		room.ownerUserId = target.userId;
		appendActivity(
			room,
			params.actorUserId,
			member.displayLabel,
			"ownership_transferred",
			`Transferred Room ownership to ${target.displayLabel}`,
		);
	}

	if (params.archive !== undefined) {
		assertRole(room, params.actorUserId, ["owner"]);
		room.archivedAt = params.archive ? new Date().toISOString() : null;
		appendActivity(
			room,
			params.actorUserId,
			member.displayLabel,
			params.archive ? "room_archived" : "room_unarchived",
			params.archive ? "Archived Room" : "Restored Room from archive",
		);
	}

	if (params.name !== undefined) room.name = params.name.trim();
	if (params.description !== undefined) room.description = params.description.trim();
	if (params.monthlyBudgetMinor !== undefined) room.monthlyBudgetMinor = params.monthlyBudgetMinor;
	if (params.defaultSplitMethod !== undefined) room.defaultSplitMethod = params.defaultSplitMethod;
	if (params.requireParticipantApproval !== undefined) {
		room.requireParticipantApproval = params.requireParticipantApproval;
	}

	room.updatedAt = new Date().toISOString();
	await writeJson(roomDataKey(room.id), room);
	return sanitizeRoomForMember(room, params.actorUserId);
}

export async function createRoomInvitation(params: {
	roomId: string;
	actorUserId: string;
	expiresInHours?: number;
	maxUses?: number;
}): Promise<{ inviteCode: string; invitation: Omit<RoomInvitationRecord, "tokenDigest"> }> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const actor = assertRole(room, params.actorUserId, ["owner", "admin"]);

	const secret = generateSecureInviteSecret();
	const tokenDigest = await digestInviteSecret(secret);
	const hours = Math.max(1, Math.min(24 * 14, params.expiresInHours ?? 72));
	const maxUses = Math.max(1, Math.min(50, params.maxUses ?? 10));
	const now = Date.now();
	const invitation: RoomInvitationRecord = {
		id: crypto.randomUUID(),
		roomId: room.id,
		issuedBy: params.actorUserId,
		tokenDigest,
		expiresAt: new Date(now + hours * 3600_000).toISOString(),
		maxUses,
		useCount: 0,
		revokedAt: null,
		createdAt: new Date(now).toISOString(),
	};

	room.invitations = [invitation, ...room.invitations].slice(0, 25);
	appendActivity(
		room,
		params.actorUserId,
		actor.displayLabel,
		"invite_created",
		`${actor.displayLabel} created a time-limited invite (${hours}h, max ${maxUses} uses)`,
	);

	await writeJson(roomDataKey(room.id), room);
	await writeJson(
		inviteDigestKey(tokenDigest),
		{ roomId: room.id, inviteId: invitation.id },
		hours * 3600 + 86400,
	);

	const { tokenDigest: _discard, ...safeInvite } = invitation;
	return { inviteCode: secret, invitation: safeInvite };
}

export async function revokeRoomInvitation(params: {
	roomId: string;
	actorUserId: string;
	inviteId: string;
}): Promise<SanitizedRoomView> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const actor = assertRole(room, params.actorUserId, ["owner", "admin"]);

	const invite = room.invitations.find((i) => i.id === params.inviteId);
	if (!invite) throw new RoomError("Invitation not found.", 404);
	if (!invite.revokedAt) {
		invite.revokedAt = new Date().toISOString();
		await deleteKey(inviteDigestKey(invite.tokenDigest));
		appendActivity(
			room,
			params.actorUserId,
			actor.displayLabel,
			"invite_revoked",
			`${actor.displayLabel} revoked an invitation`,
		);
		await writeJson(roomDataKey(room.id), room);
	}
	return sanitizeRoomForMember(room, params.actorUserId);
}

export async function resolveAndJoinInvite(params: {
	inviteSecret: string;
	userId: string;
	userLabel: string;
	action: "preview" | "accept";
}): Promise<{
	preview: {
		roomId: string;
		roomName: string;
		roomType: RoomType;
		currencyCode: DisplayCurrency;
		memberCount: number;
		expiresAt: string;
		alreadyMember: boolean;
	};
	joined: boolean;
}> {
	const cleanSecret = params.inviteSecret.trim();
	if (!cleanSecret || cleanSecret.length < 10) {
		throw new RoomError("Invalid invitation code.", 400);
	}
	const tokenDigest = await digestInviteSecret(cleanSecret);
	const pointer = await readJson<{ roomId: string; inviteId: string }>(
		inviteDigestKey(tokenDigest),
	);
	if (!pointer) {
		throw new RoomError("Invitation is invalid, expired, or revoked.", 404);
	}
	const room = await readJson<RoomRecord>(roomDataKey(pointer.roomId));
	if (!room) {
		throw new RoomError("Room no longer exists.", 404);
	}
	const invite = room.invitations.find(
		(i) => i.id === pointer.inviteId && i.tokenDigest === tokenDigest,
	);
	if (!invite || invite.revokedAt) {
		throw new RoomError("Invitation has been revoked.", 410);
	}
	if (Date.now() > Date.parse(invite.expiresAt)) {
		throw new RoomError("Invitation has expired.", 410);
	}
	if (invite.useCount >= invite.maxUses) {
		throw new RoomError("Invitation usage limit has been reached.", 410);
	}

	const existingMember = room.members.find((m) => m.userId === params.userId);
	const alreadyMember = Boolean(existingMember && existingMember.status === "active");
	const preview = {
		roomId: room.id,
		roomName: room.name,
		roomType: room.roomType,
		currencyCode: room.currencyCode,
		memberCount: room.members.filter((m) => m.status === "active").length,
		expiresAt: invite.expiresAt,
		alreadyMember,
	};

	if (params.action === "preview" || alreadyMember) {
		return { preview, joined: alreadyMember };
	}

	const now = new Date().toISOString();
	const safeLabel = params.userLabel.trim() || "Member";
	if (existingMember) {
		existingMember.status = "active";
		existingMember.role = existingMember.role === "owner" ? "owner" : "member";
		existingMember.leftAt = null;
		existingMember.displayLabel = safeLabel;
	} else {
		room.members.push({
			userId: params.userId,
			displayLabel: safeLabel,
			role: "member",
			status: "active",
			autoAcceptExpenses: false,
			joinedAt: now,
			leftAt: null,
		});
	}
	invite.useCount += 1;
	appendActivity(room, params.userId, safeLabel, "member_joined", `${safeLabel} joined the Room`);

	await writeJson(roomDataKey(room.id), room);
	await addUserRoomIndex(params.userId, room.id);
	await notifyRoomMembers(
		room,
		params.userId,
		"member_joined",
		`${safeLabel} joined "${room.name}".`,
	);

	return {
		preview: {
			...preview,
			memberCount: room.members.filter((m) => m.status === "active").length,
			alreadyMember: true,
		},
		joined: true,
	};
}

export async function manageRoomMembership(params: {
	roomId: string;
	actorUserId: string;
	action: "set_role" | "remove_member" | "leave";
	targetUserId?: string;
	newRole?: RoomRole;
}): Promise<{ left: boolean; view?: SanitizedRoomView; outstandingBalanceMinor?: number }> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const actor = assertActiveMember(room, params.actorUserId);
	const ledger = computeRoomLedgerSummary(room);

	if (params.action === "leave") {
		const activeMembers = room.members.filter((m) => m.status === "active");
		if (actor.role === "owner" && activeMembers.length > 1) {
			throw new RoomError("Transfer ownership to another member before leaving this Room.", 409);
		}
		const myBal = ledger.balances.find((b) => b.userId === actor.userId)?.netBalanceMinor ?? 0;
		actor.status = "left";
		actor.leftAt = new Date().toISOString();
		appendActivity(
			room,
			actor.userId,
			actor.displayLabel,
			"member_left",
			`${actor.displayLabel} left the Room${myBal !== 0 ? " (outstanding balance preserved on ledger)" : ""}`,
		);
		await writeJson(roomDataKey(room.id), room);
		await removeUserRoomIndex(actor.userId, room.id);
		await notifyRoomMembers(
			room,
			actor.userId,
			"member_left",
			`${actor.displayLabel} left "${room.name}".`,
		);
		return { left: true, outstandingBalanceMinor: myBal };
	}

	const target = room.members.find(
		(m) => m.userId === params.targetUserId && m.status === "active",
	);
	if (!target) throw new RoomError("Target active member not found.", 404);

	if (params.action === "set_role") {
		assertRole(room, params.actorUserId, ["owner"]);
		if (!params.newRole || params.newRole === "owner") {
			throw new RoomError("Use ownership transfer to assign Owner role.", 400);
		}
		if (target.userId === actor.userId) {
			throw new RoomError("Owner cannot demote themselves without transferring ownership.", 409);
		}
		target.role = params.newRole;
		appendActivity(
			room,
			actor.userId,
			actor.displayLabel,
			"role_updated",
			`${target.displayLabel} role updated to ${params.newRole}`,
		);
		await writeJson(roomDataKey(room.id), room);
		return { left: false, view: sanitizeRoomForMember(room, actor.userId) };
	}

	assertRole(room, params.actorUserId, ["owner", "admin"]);
	if (target.role === "owner" || (actor.role === "admin" && target.role === "admin")) {
		throw new RoomError("You cannot remove a member with equal or higher privileges.", 403);
	}
	target.status = "removed";
	target.leftAt = new Date().toISOString();
	appendActivity(
		room,
		actor.userId,
		actor.displayLabel,
		"member_removed",
		`${actor.displayLabel} removed ${target.displayLabel} (historical ledger preserved)`,
	);
	await writeJson(roomDataKey(room.id), room);
	await removeUserRoomIndex(target.userId, room.id);
	await pushNotification(
		target.userId,
		{ id: room.id, name: room.name },
		"member_removed",
		`You were removed from "${room.name}". Historical accounting remains preserved.`,
	);
	return { left: false, view: sanitizeRoomForMember(room, actor.userId) };
}

export async function createSharedExpense(params: {
	roomId: string;
	actorUserId: string;
	title: string;
	note?: string;
	totalAmountMinor: number;
	category: ExpenseCategory;
	expenseDate: string;
	splitMethod: RoomSplitMethod;
	payers: RoomExpensePayer[];
	participants: SplitInputParticipant[];
}): Promise<{ view: SanitizedRoomView; expense: RoomExpenseRecord }> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	if (room.archivedAt) throw new RoomError("Archived Rooms are read-only.", 409);
	const actor = assertActiveMember(room, params.actorUserId);

	const activeIds = new Set(room.members.filter((m) => m.status === "active").map((m) => m.userId));
	for (const p of params.payers) {
		if (!activeIds.has(p.payerUserId)) {
			throw new RoomError("Every payer must be an active member of this Room.", 400);
		}
	}
	for (const pt of params.participants) {
		if (!activeIds.has(pt.userId)) {
			throw new RoomError("Every participant must be an active member of this Room.", 400);
		}
	}

	validateExpensePayers(params.totalAmountMinor, params.payers);
	const computedShares = calculateExpenseShares({
		totalAmountMinor: params.totalAmountMinor,
		splitMethod: params.splitMethod,
		participants: params.participants,
	});

	const now = new Date().toISOString();
	const shares = computedShares.map((s) => {
		const member = room.members.find((m) => m.userId === s.userId);
		const autoApproved =
			s.userId === params.actorUserId ||
			!room.requireParticipantApproval ||
			Boolean(member?.autoAcceptExpenses);
		return {
			participantUserId: s.userId,
			shareAmountMinor: s.shareAmountMinor,
			status: autoApproved ? ("accepted" as const) : ("pending" as const),
			disputeReason: "",
			respondedAt: autoApproved ? now : null,
		};
	});

	const expense: RoomExpenseRecord = {
		id: crypto.randomUUID(),
		roomId: room.id,
		createdBy: params.actorUserId,
		title: params.title.trim(),
		note: (params.note ?? "").trim(),
		totalAmountMinor: params.totalAmountMinor,
		currencyCode: room.currencyCode,
		category: params.category,
		splitMethod: params.splitMethod,
		expenseDate: params.expenseDate,
		status: deriveExpenseStatusFromShares(shares),
		payers: params.payers,
		shares,
		comments: [],
		revision: 1,
		createdAt: now,
		updatedAt: now,
	};

	room.expenses = [expense, ...room.expenses];
	appendActivity(
		room,
		params.actorUserId,
		actor.displayLabel,
		"expense_added",
		`${actor.displayLabel} added "${expense.title}" (${expense.status})`,
	);
	await writeJson(roomDataKey(room.id), room);

	const pendingUsers = shares
		.filter((s) => s.status === "pending" && s.participantUserId !== params.actorUserId)
		.map((s) => s.participantUserId);
	await Promise.all(
		pendingUsers.map((uid) =>
			pushNotification(
				uid,
				{ id: room.id, name: room.name },
				"expense_approval_needed",
				`${actor.displayLabel} added "${expense.title}" for your confirmation in "${room.name}".`,
			),
		),
	);

	return { view: sanitizeRoomForMember(room, params.actorUserId), expense };
}

export async function respondToExpenseShare(params: {
	roomId: string;
	actorUserId: string;
	expenseId: string;
	decision: "accepted" | "disputed";
	disputeReason?: string;
}): Promise<SanitizedRoomView> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const actor = assertActiveMember(room, params.actorUserId);

	const expense = room.expenses.find((e) => e.id === params.expenseId);
	if (!expense) throw new RoomError("Shared expense not found.", 404);

	const share = expense.shares.find((s) => s.participantUserId === params.actorUserId);
	if (!share) {
		throw new RoomError("Only assigned participants can accept or dispute their share.", 403);
	}

	const now = new Date().toISOString();
	share.status = params.decision;
	share.disputeReason =
		params.decision === "disputed" ? (params.disputeReason ?? "Share disputed").slice(0, 240) : "";
	share.respondedAt = now;

	expense.status = deriveExpenseStatusFromShares(expense.shares);
	expense.revision += 1;
	expense.updatedAt = now;

	appendActivity(
		room,
		actor.userId,
		actor.displayLabel,
		params.decision === "accepted" ? "share_accepted" : "share_disputed",
		`${actor.displayLabel} ${params.decision} their share on "${expense.title}"`,
	);
	await writeJson(roomDataKey(room.id), room);

	if (expense.createdBy !== actor.userId) {
		await pushNotification(
			expense.createdBy,
			{ id: room.id, name: room.name },
			params.decision === "disputed" ? "expense_disputed" : "expense_accepted",
			`${actor.displayLabel} ${params.decision} "${expense.title}" in "${room.name}".`,
		);
	}
	return sanitizeRoomForMember(room, params.actorUserId);
}

export async function proposeSettlementOffer(params: {
	roomId: string;
	debtorUserId: string;
	creditorUserId: string;
	settlementType: SettlementType;
	proposedValueMinor: number;
	cashComponentMinor?: number;
	itemDescription: string;
	externalUrl?: string;
	requiredByDate?: string | null;
	obligationReference?: string;
	notes?: string;
}): Promise<{ view: SanitizedRoomView; offer: RoomSettlementOffer }> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	if (room.archivedAt) throw new RoomError("Archived Rooms are read-only.", 409);

	const debtor = assertActiveMember(room, params.debtorUserId);
	const creditor = room.members.find((m) => m.userId === params.creditorUserId);
	if (!creditor || creditor.userId === debtor.userId) {
		throw new RoomError("Select a valid creditor in this Room.", 400);
	}

	const ledger = computeRoomLedgerSummary(room);
	const debtorBal = ledger.balances.find((b) => b.userId === debtor.userId)?.netBalanceMinor ?? 0;
	const creditorBal =
		ledger.balances.find((b) => b.userId === creditor.userId)?.netBalanceMinor ?? 0;
	const maxSettlable = Math.min(Math.max(0, -debtorBal), Math.max(0, creditorBal));
	if (maxSettlable <= 0) {
		throw new RoomError("No outstanding balance owed to this creditor.", 409);
	}
	if (params.proposedValueMinor > maxSettlable) {
		throw new RoomError(
			`Proposed settlement exceeds current net payable (${maxSettlable} minor units).`,
			400,
		);
	}

	const cashMinor = params.cashComponentMinor ?? 0;
	if (cashMinor > params.proposedValueMinor) {
		throw new RoomError("Cash component cannot exceed total proposed settlement value.", 400);
	}

	let safeUrl = "";
	if (params.externalUrl?.trim()) {
		try {
			const parsed = new URL(params.externalUrl.trim());
			if (parsed.protocol === "https:" || parsed.protocol === "http:") {
				safeUrl = parsed.toString();
			}
		} catch {
			throw new RoomError("Enter a valid product URL starting with http:// or https://.", 400);
		}
	}

	const now = new Date().toISOString();
	const expiresAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
	const offerId = crypto.randomUUID();
	const isDirectTransfer = params.settlementType === "cash" || params.settlementType === "upi_bank";

	// Direct cash/UPI transfer reports go straight to creditor confirmation ("submitted")
	// while non-cash item/gift/grocery proposals require creditor acceptance before fulfillment.
	const initialStatus = isDirectTransfer ? "submitted" : "proposed";

	const offer: RoomSettlementOffer = {
		id: offerId,
		roomId: room.id,
		creditorUserId: creditor.userId,
		debtorUserId: debtor.userId,
		obligationReference: (params.obligationReference ?? "").trim(),
		settlementType: params.settlementType,
		proposedValueMinor: params.proposedValueMinor,
		cashComponentMinor: isDirectTransfer ? params.proposedValueMinor : cashMinor,
		creditedValueMinor: null,
		currencyCode: room.currencyCode,
		itemDescription: params.itemDescription.trim(),
		externalUrl: safeUrl,
		requiredByDate: params.requiredByDate ?? null,
		notes: (params.notes ?? "").trim(),
		fulfillmentNote: isDirectTransfer
			? "Payment sent externally; awaiting creditor confirmation."
			: "",
		disputeReason: "",
		status: initialStatus,
		expiresAt,
		confirmedAt: null,
		createdAt: now,
		updatedAt: now,
		events: [
			{
				id: crypto.randomUUID(),
				actorUserId: debtor.userId,
				eventType: initialStatus,
				creditedValueMinor: 0,
				note: params.itemDescription.trim(),
				idempotencyKey: `init:${offerId}`,
				createdAt: now,
			},
		],
	};

	room.settlements = [offer, ...room.settlements];
	appendActivity(
		room,
		debtor.userId,
		debtor.displayLabel,
		"settlement_proposed",
		`${debtor.displayLabel} proposed settlement to ${creditor.displayLabel}: ${offer.itemDescription}`,
	);
	await writeJson(roomDataKey(room.id), room);
	await pushNotification(
		creditor.userId,
		{ id: room.id, name: room.name },
		"settlement_proposed",
		`${debtor.displayLabel} sent a settlement request (${offer.itemDescription}) in "${room.name}".`,
	);

	return { view: sanitizeRoomForMember(room, debtor.userId), offer };
}

export async function transitionSettlementOffer(params: {
	roomId: string;
	actorUserId: string;
	offerId: string;
	action: "accept" | "reject" | "cancel" | "submit_fulfillment" | "confirm_settle" | "dispute";
	note?: string;
	creditedValueMinor?: number;
	idempotencyKey?: string;
}): Promise<SanitizedRoomView> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const actor = assertActiveMember(room, params.actorUserId);

	const offer = room.settlements.find((o) => o.id === params.offerId);
	if (!offer) throw new RoomError("Settlement offer not found.", 404);

	if (offer.status === "settled" || offer.status === "rejected" || offer.status === "canceled") {
		throw new RoomError("This settlement has already been finalized.", 409);
	}

	if (offer.expiresAt && Date.now() > Date.parse(offer.expiresAt)) {
		offer.status = "expired";
		offer.updatedAt = new Date().toISOString();
		await writeJson(roomDataKey(room.id), room);
		throw new RoomError("This settlement offer has expired.", 410);
	}

	const idemKey = params.idempotencyKey?.trim() || `${params.action}:${offer.id}:${actor.userId}`;
	if (offer.events.some((e) => e.idempotencyKey === idemKey)) {
		return sanitizeRoomForMember(room, actor.userId);
	}

	const now = new Date().toISOString();
	const isDebtor = actor.userId === offer.debtorUserId;
	const isCreditor = actor.userId === offer.creditorUserId;

	if (params.action === "accept") {
		if (!isCreditor) throw new RoomError("Only the creditor can accept an offer.", 403);
		if (!canTransitionSettlementStatus(offer.status, "accepted")) {
			throw new RoomError(`Cannot accept an offer in "${offer.status}" state.`, 409);
		}
		offer.status = "accepted";
		offer.events.push({
			id: crypto.randomUUID(),
			actorUserId: actor.userId,
			eventType: "accepted",
			creditedValueMinor: 0,
			note: (params.note ?? "Offer accepted by creditor").slice(0, 240),
			idempotencyKey: idemKey,
			createdAt: now,
		});
		await pushNotification(
			offer.debtorUserId,
			{ id: room.id, name: room.name },
			"settlement_accepted",
			`${actor.displayLabel} accepted your "${offer.itemDescription}" settlement offer.`,
		);
	} else if (params.action === "reject") {
		if (!isCreditor) throw new RoomError("Only the creditor can reject an offer.", 403);
		if (!canTransitionSettlementStatus(offer.status, "rejected")) {
			throw new RoomError(`Cannot reject an offer in "${offer.status}" state.`, 409);
		}
		offer.status = "rejected";
		offer.events.push({
			id: crypto.randomUUID(),
			actorUserId: actor.userId,
			eventType: "rejected",
			creditedValueMinor: 0,
			note: (params.note ?? "Declined by creditor").slice(0, 240),
			idempotencyKey: idemKey,
			createdAt: now,
		});
	} else if (params.action === "cancel") {
		if (!isDebtor) throw new RoomError("Only the debtor can cancel their proposal.", 403);
		if (!canTransitionSettlementStatus(offer.status, "canceled")) {
			throw new RoomError(`Cannot cancel an offer in "${offer.status}" state.`, 409);
		}
		offer.status = "canceled";
		offer.events.push({
			id: crypto.randomUUID(),
			actorUserId: actor.userId,
			eventType: "canceled",
			creditedValueMinor: 0,
			note: (params.note ?? "Canceled by debtor").slice(0, 240),
			idempotencyKey: idemKey,
			createdAt: now,
		});
	} else if (params.action === "submit_fulfillment") {
		if (!isDebtor) throw new RoomError("Only the debtor can mark fulfillment delivered.", 403);
		if (!canTransitionSettlementStatus(offer.status, "submitted")) {
			throw new RoomError("Creditor must accept the offer before submitting fulfillment.", 409);
		}
		offer.status = "submitted";
		offer.fulfillmentNote = (params.note ?? "Item delivered / purchase completed").slice(0, 300);
		offer.events.push({
			id: crypto.randomUUID(),
			actorUserId: actor.userId,
			eventType: "submitted",
			creditedValueMinor: 0,
			note: offer.fulfillmentNote,
			idempotencyKey: idemKey,
			createdAt: now,
		});
		await pushNotification(
			offer.creditorUserId,
			{ id: room.id, name: room.name },
			"settlement_submitted",
			`${actor.displayLabel} marked "${offer.itemDescription}" delivered. Confirm receipt to settle.`,
		);
	} else if (params.action === "confirm_settle") {
		if (!isCreditor) {
			throw new RoomError("Only the creditor can confirm receipt and settle this debt.", 403);
		}
		if (!canTransitionSettlementStatus(offer.status, "settled")) {
			throw new RoomError(
				"Debtor must submit fulfillment before creditor can confirm settlement.",
				409,
			);
		}

		// Re-check live net debt right before settlement confirmation to prevent over-settlement!
		const ledger = computeRoomLedgerSummary(room);
		const debtorBal =
			ledger.balances.find((b) => b.userId === offer.debtorUserId)?.netBalanceMinor ?? 0;
		const creditorBal =
			ledger.balances.find((b) => b.userId === offer.creditorUserId)?.netBalanceMinor ?? 0;
		const maxAllowed = Math.min(Math.max(0, -debtorBal), Math.max(0, creditorBal));
		const credited = params.creditedValueMinor ?? offer.proposedValueMinor;
		if (!Number.isInteger(credited) || credited <= 0) {
			throw new RoomError("Credited settlement value must be positive.", 400);
		}
		if (credited > maxAllowed) {
			throw new RoomError(
				`Credited value exceeds current unpaid obligation (${maxAllowed} minor units).`,
				409,
			);
		}

		offer.creditedValueMinor = credited;
		offer.status = "settled";
		offer.confirmedAt = now;
		offer.events.push({
			id: crypto.randomUUID(),
			actorUserId: actor.userId,
			eventType: "settled",
			creditedValueMinor: credited,
			note: (params.note ?? "Confirmed receipt by creditor").slice(0, 240),
			idempotencyKey: idemKey,
			createdAt: now,
		});
		await pushNotification(
			offer.debtorUserId,
			{ id: room.id, name: room.name },
			"settlement_confirmed",
			`${actor.displayLabel} confirmed "${offer.itemDescription}". Debt reduced.`,
		);
	} else if (params.action === "dispute") {
		if (!isCreditor) throw new RoomError("Only the creditor can dispute fulfillment.", 403);
		if (!canTransitionSettlementStatus(offer.status, "disputed")) {
			throw new RoomError(`Cannot dispute in "${offer.status}" state.`, 409);
		}
		offer.status = "disputed";
		offer.disputeReason = (params.note ?? "Fulfillment disputed").slice(0, 300);
		offer.events.push({
			id: crypto.randomUUID(),
			actorUserId: actor.userId,
			eventType: "disputed",
			creditedValueMinor: 0,
			note: offer.disputeReason,
			idempotencyKey: idemKey,
			createdAt: now,
		});
		await pushNotification(
			offer.debtorUserId,
			{ id: room.id, name: room.name },
			"settlement_disputed",
			`${actor.displayLabel} disputed "${offer.itemDescription}": ${offer.disputeReason}`,
		);
	}

	offer.updatedAt = now;
	appendActivity(
		room,
		actor.userId,
		actor.displayLabel,
		`settlement_${params.action}`,
		`${actor.displayLabel}: ${offer.itemDescription} -> ${offer.status}`,
	);
	await writeJson(roomDataKey(room.id), room);
	return sanitizeRoomForMember(room, actor.userId);
}

export async function addRoomExtraItem(params: {
	roomId: string;
	actorUserId: string;
	kind: "comment" | "recurring" | "shopping" | "toggle_shopping";
	expenseId?: string;
	body?: string;
	name?: string;
	amountMinor?: number;
	category?: ExpenseCategory;
	frequency?: "weekly" | "monthly" | "yearly";
	nextDueDate?: string;
	estimatedMinor?: number | null;
	linkedSettlementId?: string | null;
	itemId?: string;
}): Promise<SanitizedRoomView> {
	const room = await readJson<RoomRecord>(roomDataKey(params.roomId));
	if (!room) throw new RoomError("Room not found or access denied.", 404);
	const actor = assertActiveMember(room, params.actorUserId);
	const now = new Date().toISOString();

	if (params.kind === "comment") {
		const exp = room.expenses.find((e) => e.id === params.expenseId);
		if (!exp) throw new RoomError("Expense not found.", 404);
		const text = (params.body ?? "").trim().slice(0, 300);
		if (!text) throw new RoomError("Enter a comment.", 400);
		exp.comments.push({
			id: crypto.randomUUID(),
			authorUserId: actor.userId,
			authorLabel: actor.displayLabel,
			body: text,
			createdAt: now,
		});
	} else if (params.kind === "recurring") {
		if (!params.name?.trim() || !params.amountMinor || !params.nextDueDate) {
			throw new RoomError("Enter schedule name, amount, and due date.", 400);
		}
		const rec: RoomRecurringRule = {
			id: crypto.randomUUID(),
			createdBy: actor.userId,
			name: params.name.trim().slice(0, 120),
			amountMinor: params.amountMinor,
			category: params.category ?? "Bills",
			frequency: params.frequency ?? "monthly",
			nextDueDate: params.nextDueDate,
			status: "active",
			createdAt: now,
		};
		room.recurring = [rec, ...room.recurring];
		appendActivity(
			room,
			actor.userId,
			actor.displayLabel,
			"recurring_added",
			`Added recurring bill "${rec.name}"`,
		);
	} else if (params.kind === "shopping") {
		if (!params.name?.trim()) throw new RoomError("Enter item name.", 400);
		const item: RoomShoppingItem = {
			id: crypto.randomUUID(),
			addedBy: actor.userId,
			name: params.name.trim().slice(0, 120),
			estimatedMinor: params.estimatedMinor ?? null,
			linkedSettlementId: params.linkedSettlementId ?? null,
			completed: false,
			createdAt: now,
		};
		room.shoppingList = [item, ...room.shoppingList];
	} else if (params.kind === "toggle_shopping") {
		const target = room.shoppingList.find((i) => i.id === params.itemId);
		if (!target) throw new RoomError("Shopping item not found.", 404);
		target.completed = !target.completed;
	}

	room.updatedAt = now;
	await writeJson(roomDataKey(room.id), room);
	return sanitizeRoomForMember(room, actor.userId);
}

export function normalizeInviteCodeInput(raw: string): string {
	const trimmed = raw.trim();
	if (trimmed.includes("code=")) {
		try {
			const parsed = new URL(trimmed, "https://smartspend.local");
			return parsed.searchParams.get("code")?.trim() ?? trimmed;
		} catch {
			return trimmed;
		}
	}
	return sanitizeRedirectPath(trimmed, trimmed);
}
