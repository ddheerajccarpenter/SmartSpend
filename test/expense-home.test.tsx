import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vite-plus/test";
import { ExpenseHome } from "@/components/expense/ExpenseHome";

vi.mock("next/link", () => ({
	default: ({
		href,
		children,
		...props
	}: {
		href: string;
		children?: ReactNode;
		[key: string]: unknown;
	}) => createElement("a", { href, ...props }, children),
}));
vi.mock("@/lib/finance/client-context", () => ({
	useFinance: () => ({
		summary: {
			todayDate: "2026-12-06",
			monthExpenses: [
				{
					id: "a",
					description: "Bus",
					category: "Transport",
					expense_date: "2026-12-06",
					amount_minor: 8400,
				},
				{
					id: "b",
					description: "Cab",
					category: "Transport",
					expense_date: "2026-12-06",
					amount_minor: 4500,
				},
				{
					id: "c",
					description: "Previous day",
					category: "Food",
					expense_date: "2026-12-05",
					amount_minor: 12000,
				},
			],
		},
	}),
}));
it("renders text and voice entry with only the selected day's expenses on Home", () => {
	const html = renderToStaticMarkup(<ExpenseHome onEdit={() => {}} />);
	for (const value of [
		"Expense note",
		"Speak an expense",
		"Today",
		"₹129",
		"Bus",
		"Cab",
		"Largest today",
		"Google for transcription",
	])
		expect(html).toContain(value);
	for (const value of ["Previous day", "Budget overview", "Safe to spend"])
		expect(html).not.toContain(value);
	expect(html).toContain("Earlier day");
	expect(html).toContain("Next day");
});

it("renders quick example chips and manual add trigger when provided", () => {
	const html = renderToStaticMarkup(<ExpenseHome onEdit={() => {}} onManual={() => {}} />);
	expect(html).toContain("Manual");
	expect(html).toContain("₹84 bus and ₹45 cab");
});
