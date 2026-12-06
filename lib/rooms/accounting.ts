import type {
	RoomExpensePayer,
	RoomExpenseShare,
	RoomRecord,
	RoomSplitMethod,
	SettlementStatus,
} from "./types";

export type SplitInputParticipant = {
	userId: string;
	value?: number; // exact paise for exact, percent (0..100) for percentage, weight (>0) for weighted
};

/**
 * Computes exact integer-paise participant shares for Equal, Exact, Percentage, and Weighted splits.
 * Remainder paise are distributed deterministically (+1 paise from largest remainder / index order)
 * so the sum of shares ALWAYS equals totalAmountMinor exactly.
 */
export function calculateExpenseShares(params: {
	totalAmountMinor: number;
	splitMethod: RoomSplitMethod;
	participants: SplitInputParticipant[];
}): Array<{ userId: string; shareAmountMinor: number }> {
	const { totalAmountMinor, splitMethod, participants } = params;
	if (!Number.isInteger(totalAmountMinor) || totalAmountMinor <= 0) {
		throw new Error("Total expense amount must be a positive integer.");
	}
	const uniqueIds = new Set(participants.map((p) => p.userId));
	if (uniqueIds.size !== participants.length || participants.length === 0) {
		throw new Error("Participants must be non-empty and unique.");
	}

	if (splitMethod === "equal") {
		const n = participants.length;
		const base = Math.floor(totalAmountMinor / n);
		let remainder = totalAmountMinor - base * n;
		return participants.map((p) => {
			const extra = remainder > 0 ? 1 : 0;
			if (remainder > 0) remainder -= 1;
			return { userId: p.userId, shareAmountMinor: base + extra };
		});
	}

	if (splitMethod === "exact") {
		const shares = participants.map((p) => {
			const val = Math.round(p.value ?? -1);
			if (!Number.isInteger(val) || val < 0) {
				throw new Error("Enter valid non-negative exact amounts for each participant.");
			}
			return { userId: p.userId, shareAmountMinor: val };
		});
		const sum = shares.reduce((s, r) => s + r.shareAmountMinor, 0);
		if (sum !== totalAmountMinor) {
			throw new Error("Exact participant shares must add up exactly to the total expense.");
		}
		return shares;
	}

	if (splitMethod === "percentage") {
		const pctSum = participants.reduce((s, p) => s + (p.value ?? 0), 0);
		if (Math.abs(pctSum - 100) > 0.01) {
			throw new Error("Percentage shares must total 100%.");
		}
		const raws = participants.map((p, idx) => {
			const pct = p.value ?? 0;
			if (pct < 0) throw new Error("Percentages cannot be negative.");
			const exact = (totalAmountMinor * pct) / 100;
			const floored = Math.floor(exact);
			return { idx, userId: p.userId, floored, frac: exact - floored };
		});
		let remainder = totalAmountMinor - raws.reduce((s, r) => s + r.floored, 0);
		const byFrac = [...raws].sort((a, b) => b.frac - a.frac || a.idx - b.idx);
		const bonus = new Set<number>();
		for (let i = 0; i < remainder; i++) {
			bonus.add(byFrac[i % byFrac.length].idx);
		}
		remainder = 0;
		void remainder;
		return raws.map((r) => ({
			userId: r.userId,
			shareAmountMinor: r.floored + (bonus.has(r.idx) ? 1 : 0),
		}));
	}

	// Weighted ratio split (e.g., 2:1:1)
	const totalWeight = participants.reduce((s, p) => s + (p.value ?? 0), 0);
	if (totalWeight <= 0) {
		throw new Error("Weighted shares must have positive total weight.");
	}
	const raws = participants.map((p, idx) => {
		const w = p.value ?? 0;
		if (w < 0) throw new Error("Weights cannot be negative.");
		const exact = (totalAmountMinor * w) / totalWeight;
		const floored = Math.floor(exact);
		return { idx, userId: p.userId, floored, frac: exact - floored };
	});
	const remainder = totalAmountMinor - raws.reduce((s, r) => s + r.floored, 0);
	const byFrac = [...raws].sort((a, b) => b.frac - a.frac || a.idx - b.idx);
	const bonus = new Set<number>();
	for (let i = 0; i < remainder; i++) {
		bonus.add(byFrac[i % byFrac.length].idx);
	}
	return raws.map((r) => ({
		userId: r.userId,
		shareAmountMinor: r.floored + (bonus.has(r.idx) ? 1 : 0),
	}));
}

export function validateExpensePayers(totalAmountMinor: number, payers: RoomExpensePayer[]): void {
	const seen = new Set<string>();
	let paidSum = 0;
	for (const payer of payers) {
		if (seen.has(payer.payerUserId)) {
			throw new Error("Duplicate payer selected.");
		}
		if (!Number.isInteger(payer.amountPaidMinor) || payer.amountPaidMinor <= 0) {
			throw new Error("Each payer amount must be positive.");
		}
		seen.add(payer.payerUserId);
		paidSum += payer.amountPaidMinor;
	}
	if (paidSum !== totalAmountMinor) {
		throw new Error("Total paid across payers must equal the total expense.");
	}
}

export type MemberBalanceSummary = {
	userId: string;
	displayLabel: string;
	status: "active" | "left" | "removed";
	totalPaidMinor: number; // Cash outflow contributed for accepted Room expenses
	personalShareMinor: number; // Accepted economic share of Room expenses
	pendingShareMinor: number; // Pending approval share (not yet reflected in confirmed balance)
	settlementSentMinor: number; // Confirmed settlements sent by this user (reduces debt)
	settlementReceivedMinor: number; // Confirmed settlements received by this user (reduces receivable)
	netBalanceMinor: number; // + = owed to user, - = user owes group
};

export type PairwiseDebt = {
	debtorUserId: string;
	debtorLabel: string;
	creditorUserId: string;
	creditorLabel: string;
	amountMinor: number;
};

export type RoomLedgerSummary = {
	totalRoomSpendMinor: number; // Sum of accepted expense totals
	pendingExpensesCount: number;
	disputedExpensesCount: number;
	confirmedSettlementTotalMinor: number;
	nonCashSettlementTotalMinor: number;
	pendingOffersCount: number;
	balances: MemberBalanceSummary[];
	pairwiseDebts: PairwiseDebt[];
	reconciliationDeltaMinor: number; // Must always be 0
};

/**
 * Authoritative deterministic Room balance engine.
 * - Only expenses where all participant shares are accepted (status === "accepted") enter confirmed balances.
 * - Only settled/confirmed settlement offers reduce debts.
 * - Sum of netBalanceMinor across all members MUST equal 0.
 */
export function computeRoomLedgerSummary(room: RoomRecord): RoomLedgerSummary {
	const memberMap = new Map<string, MemberBalanceSummary>();
	for (const m of room.members) {
		memberMap.set(m.userId, {
			userId: m.userId,
			displayLabel: m.displayLabel,
			status: m.status,
			totalPaidMinor: 0,
			personalShareMinor: 0,
			pendingShareMinor: 0,
			settlementSentMinor: 0,
			settlementReceivedMinor: 0,
			netBalanceMinor: 0,
		});
	}

	const ensureMember = (userId: string): MemberBalanceSummary => {
		const existing = memberMap.get(userId);
		if (existing) return existing;
		const created: MemberBalanceSummary = {
			userId,
			displayLabel: "Member",
			status: "left",
			totalPaidMinor: 0,
			personalShareMinor: 0,
			pendingShareMinor: 0,
			settlementSentMinor: 0,
			settlementReceivedMinor: 0,
			netBalanceMinor: 0,
		};
		memberMap.set(userId, created);
		return created;
	};

	let totalRoomSpendMinor = 0;
	let pendingExpensesCount = 0;
	let disputedExpensesCount = 0;

	for (const expense of room.expenses) {
		if (expense.status === "disputed") {
			disputedExpensesCount += 1;
			continue;
		}
		if (expense.status === "pending") {
			pendingExpensesCount += 1;
			for (const share of expense.shares) {
				if (share.status === "pending") {
					ensureMember(share.participantUserId).pendingShareMinor += share.shareAmountMinor;
				}
			}
			continue;
		}

		// Accepted shared expense contributes deterministically to paid & share columns.
		totalRoomSpendMinor += expense.totalAmountMinor;
		for (const payer of expense.payers) {
			ensureMember(payer.payerUserId).totalPaidMinor += payer.amountPaidMinor;
		}
		for (const share of expense.shares) {
			ensureMember(share.participantUserId).personalShareMinor += share.shareAmountMinor;
		}
	}

	let confirmedSettlementTotalMinor = 0;
	let nonCashSettlementTotalMinor = 0;
	let pendingOffersCount = 0;

	for (const offer of room.settlements) {
		if (
			offer.status === "proposed" ||
			offer.status === "accepted" ||
			offer.status === "fulfillment_pending" ||
			offer.status === "submitted"
		) {
			pendingOffersCount += 1;
			continue;
		}

		if (offer.status === "settled" || offer.status === "confirmed") {
			const credited = offer.creditedValueMinor ?? offer.proposedValueMinor;
			confirmedSettlementTotalMinor += credited;
			if (offer.settlementType !== "cash" && offer.settlementType !== "upi_bank") {
				const nonCashPortion = Math.max(0, credited - offer.cashComponentMinor);
				nonCashSettlementTotalMinor += nonCashPortion;
			}
			ensureMember(offer.debtorUserId).settlementSentMinor += credited;
			ensureMember(offer.creditorUserId).settlementReceivedMinor += credited;
		}
	}

	const balances: MemberBalanceSummary[] = [];
	let reconciliationDeltaMinor = 0;
	for (const b of memberMap.values()) {
		b.netBalanceMinor =
			b.totalPaidMinor - b.personalShareMinor + b.settlementSentMinor - b.settlementReceivedMinor;
		reconciliationDeltaMinor += b.netBalanceMinor;
		balances.push(b);
	}

	// Deterministic pairwise net obligations derived from current net balances
	const creditors = balances
		.filter((b) => b.netBalanceMinor > 0)
		.map((b) => ({ userId: b.userId, label: b.displayLabel, rem: b.netBalanceMinor }))
		.sort((a, b) => b.rem - a.rem || a.userId.localeCompare(b.userId));
	const debtors = balances
		.filter((b) => b.netBalanceMinor < 0)
		.map((b) => ({ userId: b.userId, label: b.displayLabel, rem: -b.netBalanceMinor }))
		.sort((a, b) => b.rem - a.rem || a.userId.localeCompare(b.userId));

	const pairwiseDebts: PairwiseDebt[] = [];
	let ci = 0;
	let di = 0;
	while (ci < creditors.length && di < debtors.length) {
		const c = creditors[ci];
		const d = debtors[di];
		const transfer = Math.min(c.rem, d.rem);
		if (transfer > 0) {
			pairwiseDebts.push({
				debtorUserId: d.userId,
				debtorLabel: d.label,
				creditorUserId: c.userId,
				creditorLabel: c.label,
				amountMinor: transfer,
			});
			c.rem -= transfer;
			d.rem -= transfer;
		}
		if (c.rem === 0) ci += 1;
		if (d.rem === 0) di += 1;
	}

	return {
		totalRoomSpendMinor,
		pendingExpensesCount,
		disputedExpensesCount,
		confirmedSettlementTotalMinor,
		nonCashSettlementTotalMinor,
		pendingOffersCount,
		balances,
		pairwiseDebts,
		reconciliationDeltaMinor,
	};
}

export function deriveExpenseStatusFromShares(
	shares: RoomExpenseShare[],
): "pending" | "accepted" | "disputed" {
	if (shares.some((s) => s.status === "disputed")) return "disputed";
	if (shares.every((s) => s.status === "accepted")) return "accepted";
	return "pending";
}

const ALLOWED_SETTLEMENT_TRANSITIONS: Record<SettlementStatus, readonly SettlementStatus[]> = {
	draft: ["proposed", "canceled"],
	proposed: ["accepted", "rejected", "canceled", "expired"],
	accepted: ["fulfillment_pending", "submitted", "canceled", "disputed", "expired"],
	fulfillment_pending: ["submitted", "canceled", "disputed", "expired"],
	submitted: ["confirmed", "settled", "disputed"],
	confirmed: ["settled"],
	settled: [],
	rejected: [],
	canceled: [],
	expired: [],
	disputed: ["submitted", "canceled"],
};

export function canTransitionSettlementStatus(
	current: SettlementStatus,
	next: SettlementStatus,
): boolean {
	return ALLOWED_SETTLEMENT_TRANSITIONS[current]?.includes(next) ?? false;
}
