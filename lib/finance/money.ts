export const MAX_AMOUNT_MINOR = 100_000_000_000; // ₹1,000,000,000.00 in paise

const SCALE_WORD_MULTIPLIERS: Record<string, number> = {
	crore: 10_000_000,
	crores: 10_000_000,
	cr: 10_000_000,
	lakh: 100_000,
	lakhs: 100_000,
	lac: 100_000,
	lacs: 100_000,
	thousand: 1_000,
	thousands: 1_000,
	hazar: 1_000,
	hazaar: 1_000,
	k: 1_000,
	hundred: 100,
	hundreds: 100,
	sau: 100,
};

function formatScaledRupees(value: number): string {
	if (!Number.isFinite(value) || value <= 0) return "";
	const roundedPaise = Math.round(value * 100);
	if (!Number.isSafeInteger(roundedPaise) || roundedPaise > MAX_AMOUNT_MINOR) return "";
	const rupees = Math.floor(roundedPaise / 100);
	const paise = roundedPaise % 100;
	return paise > 0 ? `${rupees}.${String(paise).padStart(2, "0")}` : String(rupees);
}

/**
 * Expands Indian scale terms in natural-language text (e.g., "2 lakh" -> "200000",
 * "1.5 lac" -> "150000", "ek lakh" / "lakh" -> "100000", "dedh lakh" -> "150000",
 * "1 crore" -> "10000000", "50k" -> "50000") while leaving ISO dates untouched.
 */
export function expandIndianAmountExpressions(input: string): string {
	let out = input
		.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
		.replace(/(?<![\d,])(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?![\d,])/g, (amt) =>
			amt.replaceAll(",", ""),
		);

	// Word-quantity scales like "ek lakh", "dedh lakh", "dhai lakh", "sawa lakh", "aadha lakh"
	out = out.replace(
		/\b(ek|one|a|aadha|half|sawa|dedh|dhai)\s+(crores?|cr|lakhs?|lacs?|thousands?|haza+r|hundreds?|sau)\b/gi,
		(full, qtyRaw: string, unitRaw: string) => {
			const qtyMap: Record<string, number> = {
				ek: 1,
				one: 1,
				a: 1,
				aadha: 0.5,
				half: 0.5,
				sawa: 1.25,
				dedh: 1.5,
				dhai: 2.5,
			};
			const qty = qtyMap[qtyRaw.toLowerCase()];
			const mult = SCALE_WORD_MULTIPLIERS[unitRaw.toLowerCase()];
			if (!qty || !mult) return full;
			return formatScaledRupees(qty * mult) || full;
		},
	);

	// Numeric + scale like "2 lakh", "1.5lac", "50k", "2L", "1.2 cr"
	out = out.replace(
		/(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|thousands?|haza+r|hundreds?|sau|k|l)\b/gi,
		(full, numRaw: string, unitRaw: string) => {
			const num = Number.parseFloat(numRaw);
			const unitKey = unitRaw.toLowerCase();
			const mult = unitKey === "l" ? 100_000 : SCALE_WORD_MULTIPLIERS[unitKey];
			if (!Number.isFinite(num) || !mult) return full;
			return formatScaledRupees(num * mult) || full;
		},
	);

	// Standalone "lakh" / "crore" without leading number -> 1 lakh / 1 crore
	out = out.replace(/\b(lakhs?|lacs?|crores?)\b/gi, (full, unitRaw: string) => {
		const mult = SCALE_WORD_MULTIPLIERS[unitRaw.toLowerCase()];
		return mult ? String(mult) : full;
	});

	return out;
}

/**
 * Parses a decimal rupee string, Indian-scaled string ("2 lakh", "50k"), or finite number
 * into exact integer paise without floating-point rounding drift.
 * Accepts up to 2 fractional digits; rejects negative values, NaN, and >2 decimals.
 */
export function parseRupeesToPaise(
	input: string | number,
	options: { allowZero?: boolean } = {},
): number | null {
	const raw = typeof input === "number" ? (Number.isFinite(input) ? String(input) : "") : input;
	const trimmed = expandIndianAmountExpressions(raw)
		.trim()
		.replace(/^(?:₹|rs\.?|inr)\s*/i, "")
		.replaceAll(",", "");
	if (!trimmed) return null;

	const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
	if (!match) return null;

	const rupees = Number.parseInt(match[1], 10);
	const paisePart = (match[2] ?? "").padEnd(2, "0");
	const paise = Number.parseInt(paisePart || "0", 10);

	if (!Number.isSafeInteger(rupees) || !Number.isSafeInteger(paise)) {
		return null;
	}

	const totalMinor = rupees * 100 + paise;
	if (!Number.isSafeInteger(totalMinor) || totalMinor > MAX_AMOUNT_MINOR) {
		return null;
	}
	if (!options.allowZero && totalMinor <= 0) {
		return null;
	}
	return totalMinor;
}

/**
 * Formats integer minor currency units (paise) into human-readable INR text.
 */
export function formatPaise(amountMinor: number, currency = "INR"): string {
	const symbol = currency === "INR" ? "₹" : `${currency} `;
	const negative = amountMinor < 0;
	const absMinor = Math.abs(Math.trunc(amountMinor));
	const rupees = Math.floor(absMinor / 100);
	const paise = absMinor % 100;

	const formattedRupees = new Intl.NumberFormat("en-IN").format(rupees);
	const value =
		paise > 0 ? `${formattedRupees}.${String(paise).padStart(2, "0")}` : formattedRupees;

	return negative ? `-${symbol}${value}` : `${symbol}${value}`;
}

export function paiseToEditableString(amountMinor: number): string {
	const absMinor = Math.abs(Math.trunc(amountMinor));
	const rupees = Math.floor(absMinor / 100);
	const paise = absMinor % 100;
	return paise > 0 ? `${rupees}.${String(paise).padStart(2, "0")}` : String(rupees);
}
