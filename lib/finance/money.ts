export const MAX_AMOUNT_MINOR = 100_000_000_000; // ₹1,000,000,000.00 in paise

/**
 * Parses a decimal rupee string or finite number into exact integer paise
 * without floating-point rounding drift.
 * Accepts up to 2 fractional digits; rejects negative values, NaN, and >2 decimals.
 */
export function parseRupeesToPaise(
	input: string | number,
	options: { allowZero?: boolean } = {},
): number | null {
	const raw = typeof input === "number" ? (Number.isFinite(input) ? String(input) : "") : input;
	const trimmed = raw.trim().replaceAll(",", "");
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
