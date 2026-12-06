import { z } from "zod";
import { CATEGORY_NAMES, type ExpenseCategory } from "./categories";
import { isoDateSchema } from "./schemas";

export const DISPLAY_CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export type DisplayCurrency = (typeof DISPLAY_CURRENCIES)[number];

export const DATE_FORMATS = ["DD/MM/YYYY", "YYYY-MM-DD", "MM/DD/YYYY"] as const;
export type DateFormatOption = (typeof DATE_FORMATS)[number];

export const NUMBER_FORMATS = ["indian", "standard"] as const;
export type NumberFormatOption = (typeof NUMBER_FORMATS)[number];

export const LANGUAGE_OPTIONS = ["en", "hi", "hinglish"] as const;
export type LanguageOption = (typeof LANGUAGE_OPTIONS)[number];

export const WEEK_STARTS = ["monday", "sunday"] as const;
export type WeekStartOption = (typeof WEEK_STARTS)[number];

export const BUDGET_PERIOD_MODES = ["monthly", "weekly", "custom"] as const;
export type BudgetPeriodMode = (typeof BUDGET_PERIOD_MODES)[number];

export const REDUCED_MOTION_OPTIONS = ["system", "reduce", "normal"] as const;
export type ReducedMotionOption = (typeof REDUCED_MOTION_OPTIONS)[number];

export const CURRENCY_SYMBOL_MAP: Record<DisplayCurrency, string> = {
	INR: "₹",
	USD: "$",
	EUR: "€",
	GBP: "£",
};

export const userPreferencesSchema = z.object({
	displayCurrency: z.enum(DISPLAY_CURRENCIES).default("INR"),
	dateFormat: z.enum(DATE_FORMATS).default("DD/MM/YYYY"),
	numberFormat: z.enum(NUMBER_FORMATS).default("indian"),
	preferredLanguage: z.enum(LANGUAGE_OPTIONS).default("en"),
	weekStart: z.enum(WEEK_STARTS).default("monday"),
	aiGreetingEnabled: z.boolean().default(true),
	spokenGreetingEnabled: z.boolean().default(false),
	quietMode: z.boolean().default(false),
	aiResponseLanguage: z.enum(LANGUAGE_OPTIONS).default("en"),
	autoAddHighConfidence: z.boolean().default(true),
	aiHistoryRetention: z.boolean().default(true),
	budgetAlertThresholds: z
		.array(z.number().int().min(10).max(200))
		.max(6)
		.default([50, 75, 90, 100]),
	billRemindersEnabled: z.boolean().default(true),
	weeklySummaryEnabled: z.boolean().default(true),
	reducedMotionOverride: z.enum(REDUCED_MOTION_OPTIONS).default("system"),
	budgetPeriodMode: z.enum(BUDGET_PERIOD_MODES).default("monthly"),
	weeklyBudgetMinor: z.number().int().min(0).max(100_000_000_000).nullable().default(null),
	customBudgetStart: isoDateSchema.nullable().default(null),
	customBudgetEnd: isoDateSchema.nullable().default(null),
	customBudgetMinor: z.number().int().min(0).max(100_000_000_000).nullable().default(null),
	budgetRolloverEnabled: z.boolean().default(false),
	categoryBudgetsMinor: z
		.record(z.string(), z.number().int().min(0).max(100_000_000_000))
		.default({}),
});

export type UserPreferences = z.infer<typeof userPreferencesSchema>;

export const DEFAULT_USER_PREFERENCES: UserPreferences = userPreferencesSchema.parse({});

export const updateUserPreferencesSchema = userPreferencesSchema.partial().refine((val) => {
	if (val.categoryBudgetsMinor) {
		for (const key of Object.keys(val.categoryBudgetsMinor)) {
			if (!(CATEGORY_NAMES as readonly string[]).includes(key)) {
				return false;
			}
		}
	}
	if (val.customBudgetStart && val.customBudgetEnd && val.customBudgetEnd < val.customBudgetStart) {
		return false;
	}
	return true;
}, "Invalid preferences payload.");

export function sanitizePreferencesWithDefaults(raw: unknown): UserPreferences {
	const parsed = userPreferencesSchema.safeParse(raw ?? {});
	if (!parsed.success) return { ...DEFAULT_USER_PREFERENCES };
	const cleanCatBudgets: Partial<Record<ExpenseCategory, number>> = {};
	for (const cat of CATEGORY_NAMES) {
		const v = parsed.data.categoryBudgetsMinor[cat];
		if (typeof v === "number" && Number.isInteger(v) && v >= 0) {
			cleanCatBudgets[cat] = v;
		}
	}
	return {
		...parsed.data,
		categoryBudgetsMinor: cleanCatBudgets,
	};
}

export function formatIsoDateForUser(isoDate: string, format: DateFormatOption): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
	const [y, m, d] = isoDate.split("-");
	if (format === "DD/MM/YYYY") return `${d}/${m}/${y}`;
	if (format === "MM/DD/YYYY") return `${m}/${d}/${y}`;
	return isoDate;
}

export const CURATED_TIMEZONES = [
	"Asia/Kolkata",
	"UTC",
	"Asia/Singapore",
	"Asia/Dubai",
	"Europe/London",
	"Europe/Berlin",
	"America/New_York",
	"America/Chicago",
	"America/Los_Angeles",
	"Australia/Sydney",
] as const;

export function isValidIanaTimeZone(tz: string): boolean {
	try {
		Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
		return true;
	} catch {
		return false;
	}
}
