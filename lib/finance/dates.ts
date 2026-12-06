export const DEFAULT_TIMEZONE = "Asia/Kolkata";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH_RE = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/;

function pad2(n: number): string {
	return String(n).padStart(2, "0");
}

export function isLeapYear(year: number): boolean {
	return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month1to12: number): number {
	switch (month1to12) {
		case 2:
			return isLeapYear(year) ? 29 : 28;
		case 4:
		case 6:
		case 9:
		case 11:
			return 30;
		default:
			return 31;
	}
}

export function isValidIsoDate(value: string): boolean {
	const m = ISO_DATE_RE.exec(value);
	if (!m) return false;
	const year = Number.parseInt(m[1], 10);
	const month = Number.parseInt(m[2], 10);
	const day = Number.parseInt(m[3], 10);
	if (year < 2000 || year > 2100 || month < 1 || month > 12) return false;
	return day >= 1 && day <= getDaysInMonth(year, month);
}

/**
 * Normalizes `YYYY-MM` or `YYYY-MM-DD` to the first day of that calendar month (`YYYY-MM-01`).
 */
export function normalizePeriodMonth(input: string): string | null {
	const m = ISO_MONTH_RE.exec(input.trim());
	if (!m) return null;
	const year = Number.parseInt(m[1], 10);
	const month = Number.parseInt(m[2], 10);
	if (year < 2000 || year > 2100 || month < 1 || month > 12) return null;
	if (m[3]) {
		const day = Number.parseInt(m[3], 10);
		if (day < 1 || day > getDaysInMonth(year, month)) return null;
	}
	return `${year}-${pad2(month)}-01`;
}

export function shiftPeriodMonth(periodMonth: string, deltaMonths: number): string {
	const normalized = normalizePeriodMonth(periodMonth);
	if (!normalized) {
		throw new Error("Invalid periodMonth");
	}
	const [yStr, mStr] = normalized.split("-");
	const totalMonths =
		Number.parseInt(yStr, 10) * 12 + (Number.parseInt(mStr, 10) - 1) + deltaMonths;
	const nextYear = Math.floor(totalMonths / 12);
	const nextMonth = (totalMonths % 12) + 1;
	return `${nextYear}-${pad2(nextMonth)}-01`;
}

export function getMonthDateRange(periodMonth: string): {
	start: string;
	end: string;
	daysInMonth: number;
	year: number;
	month: number;
} {
	const normalized = normalizePeriodMonth(periodMonth);
	if (!normalized) {
		throw new Error("Invalid periodMonth");
	}
	const [yStr, mStr] = normalized.split("-");
	const year = Number.parseInt(yStr, 10);
	const month = Number.parseInt(mStr, 10);
	const daysInMonth = getDaysInMonth(year, month);
	return {
		start: `${year}-${pad2(month)}-01`,
		end: `${year}-${pad2(month)}-${pad2(daysInMonth)}`,
		daysInMonth,
		year,
		month,
	};
}

/**
 * Returns the calendar date (YYYY-MM-DD) in the user's configured IANA timezone.
 */
export function getTodayDateInTimeZone(
	timeZone: string = DEFAULT_TIMEZONE,
	now: Date = new Date(),
): string {
	const safeZone = timeZone.trim() || DEFAULT_TIMEZONE;
	try {
		const parts = new Intl.DateTimeFormat("en-CA", {
			timeZone: safeZone,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
		}).formatToParts(now);
		const year = parts.find((p) => p.type === "year")?.value;
		const month = parts.find((p) => p.type === "month")?.value;
		const day = parts.find((p) => p.type === "day")?.value;
		if (year && month && day) {
			return `${year}-${month}-${day}`;
		}
	} catch {
		// Fall back to Asia/Kolkata when an unrecognized timezone string is supplied.
	}
	return getTodayDateInTimeZone(DEFAULT_TIMEZONE, now);
}

/**
 * Weekly convention: Monday through Sunday (calendar-date safe, independent of UTC offset).
 */
export function getWeekDateRange(anchorDate: string): { start: string; end: string } {
	if (!isValidIsoDate(anchorDate)) {
		throw new Error("Invalid anchorDate");
	}
	const [y, m, d] = anchorDate.split("-").map((part) => Number.parseInt(part, 10));
	const utcAnchor = new Date(Date.UTC(y, m - 1, d));
	// getUTCDay(): 0 = Sun, 1 = Mon, ..., 6 = Sat -> convert to Mon=0..Sun=6
	const mondayOffset = (utcAnchor.getUTCDay() + 6) % 7;
	const monday = new Date(Date.UTC(y, m - 1, d - mondayOffset));
	const sunday = new Date(Date.UTC(y, m - 1, d - mondayOffset + 6));

	const fmt = (dt: Date) =>
		`${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;

	return {
		start: fmt(monday),
		end: fmt(sunday),
	};
}

export function getRemainingDaysInMonth(
	periodMonth: string,
	todayDate: string,
): {
	status: "past" | "current" | "future";
	remainingDays: number;
	totalDays: number;
} {
	if (!isValidIsoDate(todayDate)) {
		throw new Error("Invalid todayDate");
	}
	const range = getMonthDateRange(periodMonth);
	const todayMonth = normalizePeriodMonth(todayDate);
	if (!todayMonth) {
		throw new Error("Invalid todayDate");
	}
	const monthPrefix = `${range.year}-${pad2(range.month)}-01`;

	if (monthPrefix < todayMonth) {
		return { status: "past", remainingDays: 0, totalDays: range.daysInMonth };
	}
	if (monthPrefix > todayMonth) {
		return { status: "future", remainingDays: range.daysInMonth, totalDays: range.daysInMonth };
	}
	const dayOfMonth = Number.parseInt(todayDate.slice(8, 10), 10);
	const remainingDays = Math.max(1, range.daysInMonth - dayOfMonth + 1);
	return { status: "current", remainingDays, totalDays: range.daysInMonth };
}

export function formatMonthLabel(periodMonth: string): string {
	const normalized = normalizePeriodMonth(periodMonth);
	if (!normalized) return periodMonth;
	const [y, m] = normalized.split("-").map((v) => Number.parseInt(v, 10));
	const dt = new Date(Date.UTC(y, m - 1, 1));
	return new Intl.DateTimeFormat("en-IN", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	}).format(dt);
}

export function nextLocalDayStart(timeZone: string, now = new Date()): number {
	const today = getTodayDateInTimeZone(timeZone, now);
	let low = now.getTime(),
		high = low + 48 * 60 * 60 * 1000;
	while (high - low > 1) {
		const middle = Math.floor((high + low) / 2);
		if (getTodayDateInTimeZone(timeZone, new Date(middle)) === today) low = middle;
		else high = middle;
	}
	return high;
}
