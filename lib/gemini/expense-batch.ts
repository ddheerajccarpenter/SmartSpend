import { z } from "zod";
import { CATEGORY_NAMES, type ExpenseCategory } from "@/lib/finance/categories";
import { parseRupeesToPaise } from "@/lib/finance/money";
import { isValidIsoDate } from "@/lib/finance/dates";
import { isoDateSchema } from "@/lib/finance/schemas";
import { callGeminiStructuredJson } from "./client";
import type { GeminiServerConfig } from "./env";

const categories: Record<string, ExpenseCategory> = {
	bus: "Transport",
	cab: "Transport",
	auto: "Transport",
	lunch: "Food",
	breakfast: "Food",
	dinner: "Food",
	chai: "Food",
	tea: "Food",
	books: "Education",
	notebooks: "Education",
};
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
export async function interpretExpenses(
	text: string,
	today: string,
	config: GeminiServerConfig,
	requireGemini = false,
) {
	const normalized = text
		.replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 2406))
		.replace(/(?<![\d,])(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?![\d,])/g, (amount) =>
			amount.replaceAll(",", ""),
		);
	if (/\bkal\b|कल/i.test(text)) throw new Error("Which date did you mean?");
	const dates = normalized.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
	if (dates.some((date) => !isValidIsoDate(date))) throw new Error("Check the expense date.");
	if (
		/(?:[-−]\s*₹?\s*\d)|[$€£]|\b(?:usd|dollars?|refund|reimbursement)\b/i.test(
			normalized.replace(/\b\d{4}-\d{2}-\d{2}\b/g, ""),
		)
	)
		throw new Error("Enter a positive expense in rupees.");

	const amounts = normalized.match(/\d+(?:\.\d+)?/g) ?? [];
	if (!amounts.length) throw new Error("Include the amount in digits.");
	const simple = normalized
		.toLowerCase()
		.replace(/^(?:today i spent|spent|aaj)\s+/, "")
		.replace(/\s+(?:kharch hue|lage)[.!]?$/, "")
		.replace(/[.!]$/, "")
		.trim();
	const pattern = /(?:₹\s*)?(\d+(?:\.\d{1,2})?)\s+(?:(?:for|on)\s+)?(\w+)(?:\s+mein)?/gy;
	const transactions: z.infer<typeof proposed>[] = [];
	let pos = 0;
	while (pos < simple.length) {
		pattern.lastIndex = pos;
		const match = pattern.exec(simple);
		if (!match || !Object.hasOwn(categories, match[2])) break;
		const word = match[2];
		transactions.push({
			amount: match[1],
			description: word[0].toUpperCase() + word.slice(1),
			category: categories[word],
			currency: "INR",
			expenseDate: today,
		});
		pos = pattern.lastIndex;
		if (pos === simple.length) break;
		const separator = /^(?:,\s*(?:and\s+)?|\s+(?:(?:and|aur)\s+)?)(?=₹?\s*\d)/.exec(
			simple.slice(pos),
		);
		if (!separator) break;
		pos += separator[0].length;
	}
	let rows = transactions;
	if (requireGemini || pos !== simple.length || !rows.length) {
		const result = await callGeminiStructuredJson({
			config,
			systemInstruction:
				"Extract only actual paid expenses from English, Hindi or Hinglish. Keep input order. Return each amount as its exact decimal rupee string. Classify train tickets, bus and cab fares as Transport. Use Other for unknown purpose. Today is " +
				today +
				". Return clarification for uncertain dates, hypothetical purchases, refunds, non-INR or missing amounts. Never guess. Keep descriptions faithful.",
			parts: [{ text: normalized }],
			outputSchema: output,
			responseJsonSchema: z.toJSONSchema(output, { target: "draft-7", unrepresentable: "any" }),
		});
		if (result.clarification || !result.transactions.length)
			throw new Error(result.clarification || "Include an amount and description.");
		rows = result.transactions;
	}
	// Separate explicit ISO dates before comparing the full multiset of monetary amounts.
	const sourceAmounts = (
		normalized.replace(/\b\d{4}-\d{2}-\d{2}\b/g, "").match(/\d+(?:\.\d+)?/g) ?? []
	).map((a) => parseRupeesToPaise(a));
	if (rows.length > 20 || rows.length !== sourceAmounts.length)
		throw new Error("Separate each expense and its amount.");
	return rows.map((row, index) => {
		const amountMinor = parseRupeesToPaise(row.amount);
		if (!amountMinor || sourceAmounts[index] !== amountMinor)
			throw new Error("Check the amounts and try again.");
		const yesterday = new Date(today + "T12:00:00Z");
		yesterday.setUTCDate(yesterday.getUTCDate() - 1);
		const allowed = new Set(dates);
		if (/\byesterday\b|बीते दिन/i.test(text)) allowed.add(yesterday.toISOString().slice(0, 10));
		if (!allowed.size || /\b(today|aaj)\b|आज/i.test(text)) allowed.add(today);
		if (!allowed.has(row.expenseDate)) throw new Error("Enter the expense date as YYYY-MM-DD.");
		return {
			amountMinor,
			description: row.description,
			category: row.category,
			expenseDate: row.expenseDate,
		};
	});
}
