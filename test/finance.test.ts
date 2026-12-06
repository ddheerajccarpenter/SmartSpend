import { describe, expect, it } from "vite-plus/test";
import {
	calculateCategorySummaries,
	calculateDailyAllowance,
	calculateSafeToSpend,
} from "../lib/finance/calculations.ts";
import {
	getMonthDateRange,
	getRemainingDaysInMonth,
	getTodayDateInTimeZone,
	getWeekDateRange,
	isValidIsoDate,
	normalizePeriodMonth,
	shiftPeriodMonth,
} from "../lib/finance/dates.ts";
import { formatPaise, MAX_AMOUNT_MINOR, parseRupeesToPaise } from "../lib/finance/money.ts";
import {
	createCommitmentSchema,
	createExpenseSchema,
	sanitizeRedirectPath,
	upsertBudgetSchema,
} from "../lib/finance/schemas.ts";

describe("Integer paise money conversion & formatting", () => {
	it("converts decimal rupees to exact integer paise without float drift", () => {
		expect(parseRupeesToPaise("19.99")).toBe(1999);
		expect(parseRupeesToPaise("10,000")).toBe(1_000_000);
		expect(parseRupeesToPaise("2 lakh")).toBe(20_000_000);
		expect(parseRupeesToPaise("1.5 lac")).toBe(15_000_000);
		expect(parseRupeesToPaise("lakh")).toBe(10_000_000);
		expect(parseRupeesToPaise("ek lakh")).toBe(10_000_000);
		expect(parseRupeesToPaise("dedh lakh")).toBe(15_000_000);
		expect(parseRupeesToPaise("50k")).toBe(5_000_000);
		expect(parseRupeesToPaise("1 crore")).toBe(1_000_000_000);
		expect(parseRupeesToPaise("0.01")).toBe(1);
		expect(parseRupeesToPaise("1000000000")).toBe(MAX_AMOUNT_MINOR);
		expect(parseRupeesToPaise("0", { allowZero: true })).toBe(0);
	});

	it("rejects zero, negative, malformed, and oversized amounts", () => {
		expect(parseRupeesToPaise("0")).toBeNull();
		expect(parseRupeesToPaise("-50")).toBeNull();
		expect(parseRupeesToPaise("12.345")).toBeNull();
		expect(parseRupeesToPaise("abc")).toBeNull();
		expect(parseRupeesToPaise("1000000000.01")).toBeNull();
	});

	it("formats positive, zero, and negative INR paise cleanly", () => {
		expect(formatPaise(230_000)).toBe("₹2,300");
		expect(formatPaise(1999)).toBe("₹19.99");
		expect(formatPaise(0)).toBe("₹0");
		expect(formatPaise(-15_000)).toBe("-₹150");
	});
});

describe("Calendar dates, leap years, and Asia/Kolkata boundaries", () => {
	it("handles February leap years, 30/31-day months, and year-end transitions", () => {
		expect(getMonthDateRange("2024-02-01")).toEqual({
			start: "2024-02-01",
			end: "2024-02-29",
			daysInMonth: 29,
			year: 2024,
			month: 2,
		});
		expect(getMonthDateRange("2026-02-01").daysInMonth).toBe(28);
		expect(getMonthDateRange("2026-04-01").daysInMonth).toBe(30);
		expect(getMonthDateRange("2026-12-01").daysInMonth).toBe(31);
		expect(shiftPeriodMonth("2026-12-01", 1)).toBe("2027-01-01");
		expect(shiftPeriodMonth("2026-01-01", -1)).toBe("2025-12-01");
		expect(normalizePeriodMonth("2026-12-19")).toBe("2026-12-01");
	});

	it("rejects impossible calendar dates", () => {
		expect(isValidIsoDate("2026-02-29")).toBe(false);
		expect(isValidIsoDate("2024-02-29")).toBe(true);
		expect(isValidIsoDate("2026-04-31")).toBe(false);
		expect(isValidIsoDate("not-a-date")).toBe(false);
	});

	it("computes local date in Asia/Kolkata across UTC midnight boundary", () => {
		// 2026-12-06 19:00 UTC is 2026-12-07 00:30 IST (+05:30)
		const utcLateEvening = new Date("2026-12-06T19:00:00Z");
		expect(getTodayDateInTimeZone("Asia/Kolkata", utcLateEvening)).toBe("2026-12-07");
	});

	it("computes Monday-through-Sunday week boundaries across year transition", () => {
		// 2026-12-31 is Thursday -> week is Mon 2026-12-28 to Sun 2027-01-03
		expect(getWeekDateRange("2026-12-31")).toEqual({
			start: "2026-12-28",
			end: "2027-01-03",
		});
	});
});

describe("Safe-to-spend, commitment payment invariance, and daily allowance", () => {
	it("produces exact Safe-to-Spend before and after commitment payment without double counting", () => {
		const monthlyBudgetMinor = 1_000_000; // ₹10,000
		const ordinaryExpenseMinor = 120_000; // ₹1,200
		const rentCommitmentMinor = 650_000; // ₹6,500

		const beforePayment = calculateSafeToSpend({
			monthlyBudgetMinor,
			monthlyExpenseTotalMinor: ordinaryExpenseMinor,
			unpaidCommitmentTotalMinor: rentCommitmentMinor,
		});
		expect(beforePayment.safeToSpendMinor).toBe(230_000); // ₹2,300
		expect(beforePayment.state).toBe("positive");

		// After paying ₹6,500 rent: expense recorded (₹7,700), unpaid commitment = ₹0
		const afterPayment = calculateSafeToSpend({
			monthlyBudgetMinor,
			monthlyExpenseTotalMinor: ordinaryExpenseMinor + rentCommitmentMinor,
			unpaidCommitmentTotalMinor: 0,
		});
		expect(afterPayment.safeToSpendMinor).toBe(230_000); // ₹2,300 unchanged!
		expect(afterPayment.monthlyExpenseTotalMinor).toBe(770_000);
	});

	it("handles missing budget, zero remaining, and negative over-budget states accurately", () => {
		expect(
			calculateSafeToSpend({
				monthlyBudgetMinor: null,
				monthlyExpenseTotalMinor: 50_000,
				unpaidCommitmentTotalMinor: 0,
			}),
		).toMatchObject({ safeToSpendMinor: null, state: "no-budget" });

		expect(
			calculateSafeToSpend({
				monthlyBudgetMinor: 100_000,
				monthlyExpenseTotalMinor: 100_000,
				unpaidCommitmentTotalMinor: 0,
			}),
		).toMatchObject({ safeToSpendMinor: 0, state: "zero" });

		expect(
			calculateSafeToSpend({
				monthlyBudgetMinor: 100_000,
				monthlyExpenseTotalMinor: 125_000,
				unpaidCommitmentTotalMinor: 25_000,
			}),
		).toMatchObject({ safeToSpendMinor: -50_000, state: "over-budget" });
	});

	it("calculates integer-paise daily allowance for current, past, and future months", () => {
		expect(getRemainingDaysInMonth("2026-12-01", "2026-12-06")).toEqual({
			status: "current",
			remainingDays: 26,
			totalDays: 31,
		});

		// Floor division: floor(230_000 / 26) = 8846 paise (26 * 8846 = 229,996 <= 230,000)
		expect(
			calculateDailyAllowance({
				safeToSpendMinor: 230_000,
				periodMonth: "2026-12-01",
				todayDate: "2026-12-06",
			}),
		).toMatchObject({ amountMinor: 8846, status: "current", remainingDays: 26 });

		// Past month omits daily allowance
		expect(
			calculateDailyAllowance({
				safeToSpendMinor: 100_000,
				periodMonth: "2026-11-01",
				todayDate: "2026-12-06",
			}),
		).toMatchObject({ amountMinor: null, status: "past" });

		// Negative safe-to-spend yields ₹0 daily allowance
		expect(
			calculateDailyAllowance({
				safeToSpendMinor: -25_000,
				periodMonth: "2026-12-01",
				todayDate: "2026-12-06",
			}),
		).toMatchObject({ amountMinor: 0, status: "current" });

		// Future month uses total days
		expect(
			calculateDailyAllowance({
				safeToSpendMinor: 310_000,
				periodMonth: "2027-01-01",
				todayDate: "2026-12-06",
			}),
		).toMatchObject({ amountMinor: 10_000, status: "future", totalDays: 31 });
	});

	it("computes category summaries and avoids division by zero on empty sets", () => {
		expect(calculateCategorySummaries([])).toEqual({ totalMinor: 0, items: [] });
		const summary = calculateCategorySummaries([
			{ category: "Food", amountMinor: 30_000 },
			{ category: "Transport", amountMinor: 10_000 },
		]);
		expect(summary.totalMinor).toBe(40_000);
		expect(summary.items[0]).toMatchObject({
			category: "Food",
			amountMinor: 30_000,
			sharePercent: 75,
		});
	});
});

describe("Input schemas and open-redirect allowlisting", () => {
	it("rejects invalid expense/budget/commitment payloads", () => {
		expect(
			createExpenseSchema.safeParse({
				amountMinor: 0,
				category: "Food",
				expenseDate: "2026-12-06",
			}).success,
		).toBe(false);

		expect(
			createExpenseSchema.safeParse({
				amountMinor: 5000,
				category: "Food",
				expenseDate: "2026-02-30",
			}).success,
		).toBe(false);

		expect(
			upsertBudgetSchema.safeParse({
				periodMonth: "2026-12",
				amountMinor: -1,
			}).success,
		).toBe(false);

		expect(
			createCommitmentSchema.safeParse({
				periodMonth: "2026-12",
				name: "   ",
				amountMinor: 1000,
				category: "Housing",
				dueDate: "2026-12-05",
			}).success,
		).toBe(false);
	});

	it("prevents open redirects outside approved internal routes", () => {
		expect(sanitizeRedirectPath("/budget")).toBe("/budget");
		expect(sanitizeRedirectPath("/activity?period=week")).toBe("/activity?period=week");
		expect(sanitizeRedirectPath("https://evil.example/phish")).toBe("/home");
		expect(sanitizeRedirectPath("//evil.example")).toBe("/home");
		expect(sanitizeRedirectPath("/\\evil.example")).toBe("/home");
		expect(sanitizeRedirectPath("/unknown-route")).toBe("/home");
	});
});
