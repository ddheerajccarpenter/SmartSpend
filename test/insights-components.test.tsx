import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vite-plus/test";
import { MonthlyRecapCard } from "@/components/financial/MonthlyRecapCard";
import { SpendingByDay } from "@/components/financial/SpendingByDay";

vi.mock("@/lib/theme", () => ({
	useTheme: () => ({ preference: "light", resolvedTheme: "light", setPreference: vi.fn() }),
}));

vi.mock("@/lib/finance/client-context", () => ({
	useFinance: () => ({
		periodMonth: "2026-12-01",
		summary: {
			profile: { currency: "INR", timezone: "Asia/Kolkata" },
			todayDate: "2026-12-06",
			periodMonth: "2026-12-01",
			weekRange: { start: "2026-11-30", end: "2026-12-06" },
			budget: { amount_minor: 1_000_000 },
			safeToSpend: { safeToSpendMinor: 850_000 },
			monthlyExpenseTotalMinor: 150_000,
			categoryBreakdown: {
				totalMinor: 150_000,
				items: [
					{ category: "Food", amountMinor: 100_000, sharePercent: 66.7, count: 2 },
					{ category: "Transport", amountMinor: 50_000, sharePercent: 33.3, count: 1 },
				],
			},
			monthExpenses: [
				{
					id: "1",
					description: "Lunch",
					category: "Food",
					expense_date: "2026-12-06",
					amount_minor: 60_000,
				},
				{
					id: "2",
					description: "Dinner",
					category: "Food",
					expense_date: "2026-12-05",
					amount_minor: 40_000,
				},
				{
					id: "3",
					description: "Cab",
					category: "Transport",
					expense_date: "2026-12-06",
					amount_minor: 50_000,
				},
			],
		},
	}),
}));

it("renders Daily, Weekly, and Monthly day-to-day explorer controls", () => {
	const html = renderToStaticMarkup(<SpendingByDay />);
	expect(html).toContain("Expense explorer");
	expect(html).toContain("Daily");
	expect(html).toContain("Weekly");
	expect(html).toContain("Monthly");
	expect(html).toContain("Active days");
	expect(html).toContain("₹1,100");
	expect(html).toContain("₹400");
});

it("renders graphical Monthly Recap card with real stats and save image action", () => {
	const html = renderToStaticMarkup(<MonthlyRecapCard />);
	expect(html).toContain("Monthly recap");
	expect(html).toContain("December 2026");
	expect(html).toContain("2/31");
	expect(html).toContain("Save image");
	expect(html).toContain("Preview");
	expect(html).toContain("Day-to-day rhythm");
});
