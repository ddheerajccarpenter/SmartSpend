import { formatPaise } from "./money";
import type { FinancialSummaryPayload } from "./client-context";

export function getTimeGreetingForTimezone(timeZone: string, now: Date = new Date()): string {
	try {
		const hourStr = new Intl.DateTimeFormat("en-GB", {
			timeZone: timeZone || "Asia/Kolkata",
			hour: "2-digit",
			hour12: false,
		}).format(now);
		const hour = Number.parseInt(hourStr, 10);
		if (hour < 12) return "Good morning";
		if (hour < 17) return "Good afternoon";
		return "Good evening";
	} catch {
		return "Hello";
	}
}

/**
 * Generates a factual dashboard greeting from verified financial data (zero LLM cost, zero fake values).
 */
export function buildContextualGreeting(summary: FinancialSummaryPayload): string {
	const currency = summary.profile.currency || "INR";
	const timeGreeting = getTimeGreetingForTimezone(summary.profile.timezone);
	const rawName = summary.profile.display_name?.trim();
	const prefix = rawName ? `${timeGreeting}, ${rawName}.` : `${timeGreeting}.`;

	const todaySpent = summary.monthExpenses
		.filter((e) => e.expense_date === summary.todayDate)
		.reduce((sum, e) => sum + Number(e.amount_minor), 0);

	const parts = [`${prefix} You've spent ${formatPaise(todaySpent, currency)} today.`];

	if (summary.budget && summary.safeToSpend.safeToSpendMinor !== null) {
		const safeMinor = summary.safeToSpend.safeToSpendMinor;
		if (safeMinor >= 0) {
			parts.push(`Your remaining monthly budget is ${formatPaise(safeMinor, currency)}.`);
		} else {
			parts.push(
				`Your monthly budget is exceeded by ${formatPaise(Math.abs(safeMinor), currency)}.`,
			);
		}
	} else {
		parts.push("No monthly budget set yet.");
	}

	return parts.join(" ");
}
