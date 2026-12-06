import { z } from "zod";
import { CATEGORY_NAMES, type ExpenseCategory } from "@/lib/finance/categories";
import { isValidIsoDate } from "@/lib/finance/dates";
import { parseRupeesToPaise } from "@/lib/finance/money";
import { isoDateSchema } from "@/lib/finance/schemas";
import { callGeminiStructuredJson } from "./client";
import type { GeminiServerConfig } from "./env";

const KEYWORD_CATEGORIES: Record<string, ExpenseCategory> = {
	// Transport
	bus: "Transport",
	cab: "Transport",
	taxi: "Transport",
	auto: "Transport",
	rickshaw: "Transport",
	petrol: "Transport",
	diesel: "Transport",
	fuel: "Transport",
	metro: "Transport",
	train: "Transport",
	ticket: "Transport",
	uber: "Transport",
	ola: "Transport",
	rapido: "Transport",
	fare: "Transport",
	parking: "Transport",
	toll: "Transport",
	// Food
	lunch: "Food",
	breakfast: "Food",
	dinner: "Food",
	brunch: "Food",
	chai: "Food",
	tea: "Food",
	coffee: "Food",
	snacks: "Food",
	snack: "Food",
	groceries: "Food",
	grocery: "Food",
	food: "Food",
	khana: "Food",
	khane: "Food",
	nashta: "Food",
	nasta: "Food",
	samosa: "Food",
	biscuits: "Food",
	biscuit: "Food",
	milk: "Food",
	fruits: "Food",
	vegetables: "Food",
	meal: "Food",
	tiffin: "Food",
	mess: "Food",
	// Education
	books: "Education",
	book: "Education",
	notebooks: "Education",
	notebook: "Education",
	stationery: "Education",
	pen: "Education",
	xerox: "Education",
	photocopy: "Education",
	print: "Education",
	tuition: "Education",
	// Health
	medicine: "Health",
	medicines: "Health",
	pharmacy: "Health",
	doctor: "Health",
	clinic: "Health",
	hospital: "Health",
	medical: "Health",
	// Housing
	rent: "Housing",
	"room rent": "Housing",
	hostel: "Housing",
	pg: "Housing",
	// Bills
	electricity: "Bills",
	wifi: "Bills",
	internet: "Bills",
	recharge: "Bills",
	bill: "Bills",
	// Shopping
	clothes: "Shopping",
	shirt: "Shopping",
	shoes: "Shopping",
	shopping: "Shopping",
	// Entertainment
	movie: "Entertainment",
	cinema: "Entertainment",
};

const NOISE_WORDS = new Set([
	"a",
	"an",
	"the",
	"for",
	"on",
	"in",
	"at",
	"to",
	"of",
	"my",
	"i",
	"today",
	"yesterday",
	"aaj",
	"maine",
	"spent",
	"paid",
	"bought",
	"got",
	"rs",
	"inr",
	"rupee",
	"rupees",
	"rupaye",
	"rupaya",
	"ka",
	"ke",
	"ki",
	"ko",
	"mein",
	"me",
	"par",
	"pe",
	"se",
	"laga",
	"lage",
	"bharaya",
	"khaya",
	"piya",
	"kharch",
	"hue",
	"hua",
	"diye",
	"diya",
	"liya",
	"liye",
	"kharida",
]);

const proposed = z.object({
	amount: z.string(),
	description: z.string().trim().min(1).max(240),
	category: z.enum(CATEGORY_NAMES),
	expenseDate: isoDateSchema,
	currency: z.literal("INR"),
});

const output = z.object({
	clarification: z.string().max(240),
	transactions: z.array(proposed).max(20),
});

export type InterpretedExpenseRow = {
	amountMinor: number;
	description: string;
	category: ExpenseCategory;
	expenseDate: string;
};

function formatTitleCase(value: string): string {
	const cleaned = value.trim().replace(/\s+/g, " ");
	if (!cleaned) return "";
	return cleaned[0].toUpperCase() + cleaned.slice(1);
}

function shiftIsoDate(isoDate: string, deltaDays: number): string {
	const dt = new Date(`${isoDate}T12:00:00Z`);
	dt.setUTCDate(dt.getUTCDate() + deltaDays);
	return dt.toISOString().slice(0, 10);
}

function resolveCategoryFromPhrase(phrase: string): {
	category: ExpenseCategory;
	description: string;
} | null {
	const tokens = phrase
		.toLowerCase()
		.replace(/[^a-z0-9\s]/g, " ")
		.split(/\s+/)
		.filter((w) => w && !NOISE_WORDS.has(w));

	if (tokens.length === 0) return null;

	// Check two-word phrases first (e.g., "room rent").
	for (let i = 0; i < tokens.length - 1; i++) {
		const bigram = `${tokens[i]} ${tokens[i + 1]}`;
		if (Object.hasOwn(KEYWORD_CATEGORIES, bigram)) {
			return {
				category: KEYWORD_CATEGORIES[bigram],
				description: formatTitleCase(tokens.join(" ")),
			};
		}
	}

	for (const token of tokens) {
		if (Object.hasOwn(KEYWORD_CATEGORIES, token)) {
			return {
				category: KEYWORD_CATEGORIES[token],
				description: formatTitleCase(tokens.join(" ")),
			};
		}
	}

	return null;
}

function tryDeterministicParse(
	normalized: string,
	defaultDate: string,
): z.infer<typeof proposed>[] | null {
	const lower = normalized
		.toLowerCase()
		.replace(/[.!?]+$/g, "")
		.trim();
	if (!lower) return null;

	// Split multi-item notes cleanly on commas, "and", "aur", "&", or adjacent "<amount> <item> <amount>" boundaries.
	const splitClauses = lower
		.replace(/\s*(?:,\s*(?:and|aur)\s+|,\s*|\s+(?:and|aur|&)\s+)/g, "|")
		.replace(
			/(\d+(?:\.\d{1,2})?\s+(?:(?:for|on|of|ka|ke|ki)\s+)?[a-z]+(?:\s+mein)?)\s+(?=(?:₹|rs\.?\s*)?\d+(?:\.\d{1,2})?\s+[a-z]+)/g,
			"$1|",
		)
		.split("|")
		.map((part) => part.trim())
		.filter(Boolean);

	if (splitClauses.length === 0 || splitClauses.length > 20) return null;

	const results: z.infer<typeof proposed>[] = [];
	for (const clause of splitClauses) {
		// Require exactly one numeric token per clause so quantities like "2 coffees for 150" go to Gemini.
		const nums = clause.match(/\d+(?:\.\d+)?/g) ?? [];
		if (nums.length !== 1) return null;

		const amountMatch = /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d{1,2})?)\s*(?:rupees?|rupaye|rs\.?)?/i.exec(
			clause,
		);
		if (!amountMatch) return null;

		const amountStr = amountMatch[1];
		if (!parseRupeesToPaise(amountStr)) return null;

		const remainder = `${clause.slice(0, amountMatch.index)} ${clause.slice(
			amountMatch.index + amountMatch[0].length,
		)}`.trim();

		const resolved = resolveCategoryFromPhrase(remainder);
		if (!resolved) return null;

		results.push({
			amount: amountStr,
			description: resolved.description,
			category: resolved.category,
			currency: "INR",
			expenseDate: defaultDate,
		});
	}

	return results.length > 0 ? results : null;
}

export async function interpretExpenses(
	text: string,
	today: string,
	config: GeminiServerConfig,
	requireGemini = false,
	userRules: Array<{ keyword: string; category: ExpenseCategory }> = [],
): Promise<InterpretedExpenseRow[]> {
	const normalized = text
		.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
		.replace(/(?<![\d,])(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?![\d,])/g, (amount) =>
			amount.replaceAll(",", ""),
		);

	if (/\b(?:tomorrow|next\s+week|next\s+month)\b|आने\s+वाला\s+कल/i.test(normalized)) {
		throw new Error("Enter expenses you have already paid.");
	}

	const hasKal = /\bkal\b|कल/i.test(normalized);
	if (hasKal && !config.configured) {
		throw new Error("Which date did you mean?");
	}

	const dates = normalized.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
	if (dates.some((date) => !isValidIsoDate(date))) {
		throw new Error("Check the expense date.");
	}

	if (
		/(?:[-−]\s*₹?\s*\d)|[$€£]|\b(?:usd|dollars?|refund|reimbursement)\b/i.test(
			normalized.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ""),
		)
	) {
		throw new Error("Enter a positive expense in rupees.");
	}

	const withoutDates = normalized.replace(/\b\d{4}-\d{2}-\d{2}\b/g, "");
	const amounts = withoutDates.match(/\d+(?:\.\d+)?/g) ?? [];
	if (!amounts.length) {
		throw new Error("Include the amount in digits.");
	}

	const yesterday = shiftIsoDate(today, -1);
	const hasExplicitYesterday = /\byesterday\b|बीते\s+दिन/i.test(normalized);
	const deterministicDate = hasExplicitYesterday && !dates.length ? yesterday : today;

	let rows: z.infer<typeof proposed>[] | null = null;
	if (!requireGemini && !hasKal && !dates.length) {
		rows = tryDeterministicParse(normalized, deterministicDate);
	}

	if (requireGemini || !rows || !rows.length) {
		const result = await callGeminiStructuredJson({
			config,
			systemInstruction: [
				"Extract only actual paid expenses from English, Hindi, or Hinglish. Keep input order.",
				"Return each amount as its exact decimal rupee string (INR).",
				"Classify train tickets, bus, auto, cab, metro, and petrol/fuel fares as Transport; medicines/doctor as Health; rent/hostel as Housing; groceries/meals/tea/snacks as Food; books/stationery as Education; utility/internet/recharge bills as Bills. Use Other only if unclear.",
				`Today is ${today} and yesterday is ${yesterday}. Resolve 'today'/'aaj' to ${today}. Resolve 'yesterday' to ${yesterday}. Resolve Hindi/Hinglish 'kal' to ${yesterday} when the sentence describes a completed/past spend (e.g. 'khaya', 'kharch', 'laga', 'bharaya', 'diya', or past items).`,
				"Return a concise non-empty `clarification` if a date is genuinely ambiguous (e.g. future vs past 'kal' with no past context), or if an expense amount is missing, hypothetical, non-INR, or a refund. Never guess or invent amounts. Keep descriptions concise and faithful.",
			].join(" "),
			parts: [{ text: normalized }],
			outputSchema: output,
			responseJsonSchema: z.toJSONSchema(output, { target: "draft-7", unrepresentable: "any" }),
		});

		if (result.clarification || !result.transactions.length) {
			throw new Error(result.clarification || "Include an amount and description.");
		}
		rows = result.transactions;
	}

	if (rows.length > 20) {
		throw new Error("Separate each expense and its amount.");
	}

	// Build multiset of candidate amounts from source text so the model cannot invent or alter amounts.
	const candidateCounts = new Map<number, number>();
	for (const rawNum of amounts) {
		const paise = parseRupeesToPaise(rawNum);
		if (paise !== null) {
			candidateCounts.set(paise, (candidateCounts.get(paise) ?? 0) + 1);
		}
	}

	const allowed = new Set(dates);
	if (hasExplicitYesterday || hasKal) {
		allowed.add(yesterday);
	}
	if (!allowed.size || /\b(?:today|aaj)\b|आज/i.test(normalized)) {
		allowed.add(today);
	}

	return rows.map((row) => {
		const amountMinor = parseRupeesToPaise(row.amount);
		if (!amountMinor) {
			throw new Error("Check the amounts and try again.");
		}
		const remaining = candidateCounts.get(amountMinor) ?? 0;
		if (remaining <= 0) {
			throw new Error("Check the amounts and try again.");
		}
		candidateCounts.set(amountMinor, remaining - 1);

		if (!allowed.has(row.expenseDate)) {
			throw new Error("Enter the expense date as YYYY-MM-DD.");
		}
		const loweredDesc = row.description.toLowerCase();
		const ruleMatch = userRules.find(
			(rule) =>
				rule.keyword.trim().length >= 2 && loweredDesc.includes(rule.keyword.trim().toLowerCase()),
		);
		return {
			amountMinor,
			description: row.description,
			category: ruleMatch ? ruleMatch.category : row.category,
			expenseDate: row.expenseDate,
		};
	});
}
