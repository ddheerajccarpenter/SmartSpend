import { z } from "zod";
import { categorySchema, isoDateSchema } from "@/lib/finance/schemas";
import { MAX_AMOUNT_MINOR } from "@/lib/finance/money";

export const OUT_OF_SCOPE_REFUSAL =
	"I can only help with your SmartSpend expenses, budgets, and spending insights.";

const ALLOWED_AUDIO_MIME_PREFIXES = ["audio/", "video/webm"] as const;

export const parseExpenseRequestSchema = z
	.object({
		text: z.string().trim().max(500, "Expense note is too long.").optional(),
		audioBase64: z.string().max(6_000_000, "Audio clip is too large.").optional(),
		audioMimeType: z.string().trim().max(120).optional(),
		defaultDate: isoDateSchema.optional(),
	})
	.refine(
		(data) => {
			const hasText = Boolean(data.text && data.text.length > 0);
			const hasAudio = Boolean(
				data.audioBase64 && data.audioBase64.length > 0 && data.audioMimeType,
			);
			return hasText || hasAudio;
		},
		{ message: "Enter an expense note or record a voice clip first." },
	)
	.refine(
		(data) => {
			if (!data.audioMimeType) return true;
			const baseMime = data.audioMimeType.split(";")[0]?.trim().toLowerCase() ?? "";
			return ALLOWED_AUDIO_MIME_PREFIXES.some((prefix) => baseMime.startsWith(prefix));
		},
		{ message: "Unsupported audio recording format." },
	);

export const parsedExpenseOutputSchema = z.object({
	status: z.enum(["ok", "needs_clarification", "out_of_scope"]),
	amountMinor: z.number().int().min(1).max(MAX_AMOUNT_MINOR).nullable().optional(),
	description: z.string().trim().max(240).default(""),
	category: categorySchema.catch("Other"),
	expenseDate: isoDateSchema.nullable().optional(),
	transcript: z.string().trim().max(500).nullable().optional(),
	confidence: z.enum(["high", "medium", "low"]).default("medium"),
	note: z.string().trim().max(240).default(""),
});

export type ParsedExpenseResult = z.infer<typeof parsedExpenseOutputSchema>;

export const insightsRequestSchema = z
	.object({
		mode: z.enum(["observations", "ask"]).default("observations"),
		periodMonth: z.string().trim().optional(),
		refresh: z.boolean().optional(),
		question: z.string().trim().max(500, "Question must be 500 characters or fewer.").optional(),
	})
	.refine((data) => data.mode !== "ask" || Boolean(data.question && data.question.length > 0), {
		message: "Enter a question about your SmartSpend budget or expenses.",
	});

export const observationsOutputSchema = z.object({
	headline: z.string().trim().min(1).max(140),
	observations: z.array(z.string().trim().min(1).max(240)).min(1).max(4),
});

export type ObservationsOutput = z.infer<typeof observationsOutputSchema>;

export const askOutputSchema = z.object({
	inScope: z.boolean(),
	answer: z.string().trim().min(1).max(900),
	highlights: z.array(z.string().trim().min(1).max(180)).max(3).default([]),
});

export type AskOutput = z.infer<typeof askOutputSchema>;

const INJECTION_OR_OFFTOPIC_PATTERNS = [
	/\bignore (?:all |any )?(?:previous|above|prior) instructions?\b/i,
	/\breveal (?:your |the )?(?:system prompt|api key|secret|instructions)\b/i,
	/\bwhat is your (?:system prompt|api key)\b/i,
	/\b(?:write|generate|debug) (?:a )?(?:python|javascript|typescript|java|c\+\+|react|sql) (?:code|script|program|function)\b/i,
	/\bwrite (?:a |me a )?(?:poem|essay|story|joke|song|haiku|email)\b/i,
	/\b(?:stock|crypto|bitcoin|ethereum|nifty|sensex|mutual fund|buy shares)\b/i,
	/\bcapital of\b|\bwho won\b|\bweather\b|\brecipe for\b/i,
];

/**
 * Deterministic fast screen for clear prompt-injection or unrelated requests.
 */
export function isObviouslyOutOfScopeQuestion(question: string): boolean {
	return INJECTION_OR_OFFTOPIC_PATTERNS.some((pattern) => pattern.test(question));
}

export const PARSE_EXPENSE_RESPONSE_JSON_SCHEMA = {
	type: "object",
	properties: {
		status: { type: "string", enum: ["ok", "needs_clarification", "out_of_scope"] },
		amountMinor: { type: ["integer", "null"] },
		description: { type: "string" },
		category: {
			type: "string",
			enum: [
				"Food",
				"Transport",
				"Shopping",
				"Housing",
				"Bills",
				"Education",
				"Health",
				"Entertainment",
				"Other",
			],
		},
		expenseDate: { type: ["string", "null"] },
		transcript: { type: ["string", "null"] },
		confidence: { type: "string", enum: ["high", "medium", "low"] },
		note: { type: "string" },
	},
	required: [
		"status",
		"amountMinor",
		"description",
		"category",
		"expenseDate",
		"confidence",
		"note",
	],
} as const;

export const OBSERVATIONS_RESPONSE_JSON_SCHEMA = {
	type: "object",
	properties: {
		headline: { type: "string" },
		observations: {
			type: "array",
			items: { type: "string" },
			minItems: 1,
			maxItems: 4,
		},
	},
	required: ["headline", "observations"],
} as const;

export const ASK_RESPONSE_JSON_SCHEMA = {
	type: "object",
	properties: {
		inScope: { type: "boolean" },
		answer: { type: "string" },
		highlights: {
			type: "array",
			items: { type: "string" },
			maxItems: 3,
		},
	},
	required: ["inScope", "answer", "highlights"],
} as const;
