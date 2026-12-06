import { z } from "zod";
import { CATEGORY_NAMES, type ExpenseCategory } from "@/lib/finance/categories";
import { DISPLAY_CURRENCIES, type DisplayCurrency } from "@/lib/finance/preferences";
import { isoDateSchema, positiveMinorSchema } from "@/lib/finance/schemas";

export const ROOM_TYPES = ["Flat", "Friends", "Travel", "Family", "Custom"] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ROOM_SPLIT_METHODS = ["equal", "exact", "percentage", "weighted"] as const;
export type RoomSplitMethod = (typeof ROOM_SPLIT_METHODS)[number];

export const ROOM_ROLES = ["owner", "admin", "member"] as const;
export type RoomRole = (typeof ROOM_ROLES)[number];

export const SETTLEMENT_TYPES = [
	"cash",
	"upi_bank",
	"purchase_item",
	"gift",
	"groceries_supplies",
	"mixed_cash_noncash",
	"partial",
] as const;
export type SettlementType = (typeof SETTLEMENT_TYPES)[number];

export const SETTLEMENT_STATUSES = [
	"draft",
	"proposed",
	"accepted",
	"fulfillment_pending",
	"submitted",
	"confirmed",
	"settled",
	"rejected",
	"canceled",
	"expired",
	"disputed",
] as const;
export type SettlementStatus = (typeof SETTLEMENT_STATUSES)[number];

export type RoomMemberRecord = {
	userId: string;
	displayLabel: string;
	role: RoomRole;
	status: "active" | "left" | "removed";
	autoAcceptExpenses: boolean;
	joinedAt: string;
	leftAt: string | null;
};

export type RoomInvitationRecord = {
	id: string;
	roomId: string;
	issuedBy: string;
	tokenDigest: string;
	expiresAt: string;
	maxUses: number;
	useCount: number;
	revokedAt: string | null;
	createdAt: string;
};

export type RoomExpensePayer = {
	payerUserId: string;
	amountPaidMinor: number;
};

export type RoomExpenseShare = {
	participantUserId: string;
	shareAmountMinor: number;
	status: "pending" | "accepted" | "disputed";
	disputeReason: string;
	respondedAt: string | null;
};

export type RoomExpenseRecord = {
	id: string;
	roomId: string;
	createdBy: string;
	title: string;
	note: string;
	totalAmountMinor: number;
	currencyCode: DisplayCurrency;
	category: ExpenseCategory;
	splitMethod: RoomSplitMethod;
	expenseDate: string;
	status: "pending" | "accepted" | "disputed";
	payers: RoomExpensePayer[];
	shares: RoomExpenseShare[];
	comments: Array<{
		id: string;
		authorUserId: string;
		authorLabel: string;
		body: string;
		createdAt: string;
	}>;
	revision: number;
	createdAt: string;
	updatedAt: string;
};

export type RoomSettlementEvent = {
	id: string;
	actorUserId: string;
	eventType:
		| "proposed"
		| "accepted"
		| "rejected"
		| "canceled"
		| "submitted"
		| "confirmed"
		| "settled"
		| "disputed"
		| "expired";
	creditedValueMinor: number;
	note: string;
	idempotencyKey: string;
	createdAt: string;
};

export type RoomSettlementOffer = {
	id: string;
	roomId: string;
	creditorUserId: string;
	debtorUserId: string;
	obligationReference: string;
	settlementType: SettlementType;
	proposedValueMinor: number;
	cashComponentMinor: number;
	creditedValueMinor: number | null;
	currencyCode: DisplayCurrency;
	itemDescription: string;
	externalUrl: string;
	requiredByDate: string | null;
	notes: string;
	fulfillmentNote: string;
	disputeReason: string;
	status: SettlementStatus;
	expiresAt: string | null;
	confirmedAt: string | null;
	createdAt: string;
	updatedAt: string;
	events: RoomSettlementEvent[];
};

export type RoomActivityRecord = {
	id: string;
	roomId: string;
	actorUserId: string;
	actorLabel: string;
	activityType: string;
	summary: string;
	createdAt: string;
};

export type RoomRecurringRule = {
	id: string;
	createdBy: string;
	name: string;
	amountMinor: number;
	category: ExpenseCategory;
	frequency: "weekly" | "monthly" | "yearly";
	nextDueDate: string;
	status: "active" | "paused";
	createdAt: string;
};

export type RoomShoppingItem = {
	id: string;
	addedBy: string;
	name: string;
	estimatedMinor: number | null;
	linkedSettlementId: string | null;
	completed: boolean;
	createdAt: string;
};

export type RoomRecord = {
	id: string;
	name: string;
	description: string;
	ownerUserId: string;
	roomType: RoomType;
	currencyCode: DisplayCurrency;
	monthlyBudgetMinor: number | null;
	defaultSplitMethod: RoomSplitMethod;
	requireParticipantApproval: boolean;
	archivedAt: string | null;
	createdAt: string;
	updatedAt: string;
	members: RoomMemberRecord[];
	invitations: RoomInvitationRecord[];
	expenses: RoomExpenseRecord[];
	settlements: RoomSettlementOffer[];
	activity: RoomActivityRecord[];
	recurring: RoomRecurringRule[];
	shoppingList: RoomShoppingItem[];
};

export type RoomNotificationRecord = {
	id: string;
	userId: string;
	roomId: string;
	roomName: string;
	kind: string;
	message: string;
	readAt: string | null;
	createdAt: string;
};

export const createRoomSchema = z.object({
	name: z.string().trim().min(1, "Enter a room name.").max(100),
	description: z.string().trim().max(300).default(""),
	roomType: z.enum(ROOM_TYPES).default("Flat"),
	currencyCode: z.enum(DISPLAY_CURRENCIES).default("INR"),
	monthlyBudgetMinor: z.number().int().min(0).max(100_000_000_000).nullable().optional(),
	defaultSplitMethod: z.enum(ROOM_SPLIT_METHODS).default("equal"),
	requireParticipantApproval: z.boolean().default(true),
});

export const createRoomExpenseSchema = z.object({
	title: z.string().trim().min(1, "Enter an expense description.").max(200),
	note: z.string().trim().max(400).default(""),
	totalAmountMinor: positiveMinorSchema,
	category: z.enum(CATEGORY_NAMES),
	expenseDate: isoDateSchema,
	splitMethod: z.enum(ROOM_SPLIT_METHODS),
	payers: z
		.array(
			z.object({
				payerUserId: z.string().uuid(),
				amountPaidMinor: positiveMinorSchema,
			}),
		)
		.min(1, "Select at least one payer."),
	participants: z
		.array(
			z.object({
				userId: z.string().uuid(),
				value: z.number().nonnegative().optional(),
			}),
		)
		.min(1, "Select at least one participant."),
});

export const createSettlementOfferSchema = z.object({
	creditorUserId: z.string().uuid(),
	settlementType: z.enum(SETTLEMENT_TYPES),
	proposedValueMinor: positiveMinorSchema,
	cashComponentMinor: z.number().int().min(0).max(100_000_000_000).default(0),
	itemDescription: z.string().trim().min(1, "Describe the settlement.").max(240),
	externalUrl: z.string().trim().max(400).default(""),
	requiredByDate: isoDateSchema.nullable().optional(),
	obligationReference: z.string().trim().max(200).default(""),
	notes: z.string().trim().max(400).default(""),
});

export function settlementTypeLabel(type: SettlementType): string {
	switch (type) {
		case "cash":
			return "Cash recorded";
		case "upi_bank":
			return "UPI / Bank transfer";
		case "purchase_item":
			return "Buy agreed item";
		case "gift":
			return "Agreed gift";
		case "groceries_supplies":
			return "Buy groceries / supplies";
		case "mixed_cash_noncash":
			return "Cash + item mix";
		case "partial":
			return "Partial settlement";
	}
}
