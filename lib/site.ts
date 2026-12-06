import { env } from "cloudflare:workers";
import type { Metadata } from "next";
export const publicPages = {
	"/": [
		"SmartSpend | Voice expense tracker and monthly budget",
		"Record rupee expenses by voice or text, see daily and weekly spending, and track the money available after unpaid commitments.",
	],
	"/about": [
		"About SmartSpend | Personal expense tracking",
		"Learn who SmartSpend is for and how it organizes personal spending, monthly budgets and upcoming commitments.",
	],
	"/how-it-works": [
		"How SmartSpend works | From voice note to expense",
		"Learn how to record an expense, correct a category and follow your monthly spending in SmartSpend.",
	],
	"/expense-guide": [
		"How to log and categorize expenses in SmartSpend",
		"Examples for recording train fares, splitting a note into multiple purchases, correcting mistakes and reading your available budget.",
	],
	"/privacy": [
		"Privacy | SmartSpend",
		"How SmartSpend processes expense records, microphone recordings, account information and spending insights.",
	],
} as const;
export function siteOrigin() {
	const value = (env as unknown as { SITE_URL?: string }).SITE_URL || process.env.SITE_URL;
	if (!value) return undefined;
	try {
		const url = new URL(value);
		return url.protocol === "https:" ? url.origin : undefined;
	} catch {
		return undefined;
	}
}
export function pageMetadata(path: keyof typeof publicPages): Metadata {
	const [title, description] = publicPages[path];
	const origin = siteOrigin(),
		url = origin ? origin + path : undefined;
	return {
		title,
		description,
		alternates: url ? { canonical: url } : undefined,
		openGraph: { type: "website", siteName: "SmartSpend", title, description, url },
		twitter: { card: "summary", title, description },
	};
}
