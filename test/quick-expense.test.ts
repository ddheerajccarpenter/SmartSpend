import { expect, it } from "vite-plus/test";
import { interpretExpenses } from "@/lib/gemini/expense-batch";
const config = { apiKey: "", configured: false, model: "" };
const parse = (s: string) => interpretExpenses(s, "2026-12-06", config);
it.each([
	["84 bus and 45 for cab", [8400, 4500], ["Transport", "Transport"]],
	["Today I spent ₹100 on lunch and ₹200 on books", [10000, 20000], ["Food", "Education"]],
	["Aaj 40 auto mein lage", [4000], ["Transport"]],
	["Aaj 50 chai mein aur 90 dinner mein kharch hue", [5000, 9000], ["Food", "Food"]],
	["120 lunch 40 auto 250 notebooks", [12000, 4000, 25000], ["Food", "Transport", "Education"]],
	[
		"Spent 100 on breakfast, 200 on books, and 30 on tea",
		[10000, 20000, 3000],
		["Food", "Education", "Food"],
	],
	["₹45.50 cab", [4550], ["Transport"]],
	["₹150 lunch", [15000], ["Food"]],
	["Spent 250 rupees on lunch.", [25000], ["Food"]],
	["Auto ka 60 rupaye laga.", [6000], ["Transport"]],
	["Aaj 120 ka petrol bharaya.", [12000], ["Transport"]],
	["₹500 groceries and ₹90 snacks.", [50000, 9000], ["Food", "Food"]],
	["Paid 7500 for room rent.", [750000], ["Housing"]],
	["Bought tea for 20 and biscuits for 30.", [2000, 3000], ["Food", "Food"]],
	["Spent 2 lakh on tuition", [20_000_000], ["Education"]],
	["Aaj 1.5 lakh rent", [15_000_000], ["Housing"]],
	["Paid lakh rupees for hostel", [10_000_000], ["Housing"]],
	["50k dinner and 200 auto", [5_000_000, 20_000], ["Food", "Transport"]],
] as const)("saves clear note %s", async (text, amounts, categories) => {
	const rows = await parse(text);
	expect(rows.map((r) => r.amountMinor)).toEqual(amounts);
	expect(rows.map((r) => r.category)).toEqual(categories);
	expect(rows.every((r) => r.expenseDate === "2026-12-06")).toBe(true);
});

it("resolves yesterday expenses deterministically without Gemini", async () => {
	const rows = await parse("Yesterday I spent 200 on medicine.");
	expect(rows).toEqual([
		{
			amountMinor: 20000,
			description: "Medicine",
			category: "Health",
			expenseDate: "2026-12-05",
		},
	]);
});

it("handles Hinglish kal and quantity phrases via Gemini without inventing amounts", async () => {
	const fetcher = vi
		.spyOn(globalThis, "fetch")
		.mockResolvedValueOnce(
			Response.json({
				candidates: [
					{
						content: {
							parts: [
								{
									text: JSON.stringify({
										clarification: "",
										transactions: [
											{
												amount: "150",
												currency: "INR",
												description: "Khana",
												category: "Food",
												expenseDate: "2026-12-05",
											},
										],
									}),
								},
							],
						},
					},
				],
			}),
		)
		.mockResolvedValueOnce(
			Response.json({
				candidates: [
					{
						content: {
							parts: [
								{
									text: JSON.stringify({
										clarification: "",
										transactions: [
											{
												amount: "150",
												currency: "INR",
												description: "2 coffees",
												category: "Food",
												expenseDate: "2026-12-06",
											},
										],
									}),
								},
							],
						},
					},
				],
			}),
		);
	try {
		const cfg = { configured: true, apiKey: "test", model: "gemini-3.5-flash-lite" };
		const kalRows = await interpretExpenses("Maine kal 150 ka khana khaya.", "2026-12-06", cfg);
		expect(kalRows).toEqual([
			{
				amountMinor: 15000,
				description: "Khana",
				category: "Food",
				expenseDate: "2026-12-05",
			},
		]);
		const qtyRows = await interpretExpenses("Bought 2 coffees for 150", "2026-12-06", cfg);
		expect(qtyRows).toEqual([
			{
				amountMinor: 15000,
				description: "2 coffees",
				category: "Food",
				expenseDate: "2026-12-06",
			},
		]);
	} finally {
		fetcher.mockRestore();
	}
});

it("resolves yesterday expenses deterministically without Gemini", async () => {
	const rows = await parse("Yesterday I spent 200 on medicine.");
	expect(rows).toEqual([
		{
			amountMinor: 20000,
			description: "Medicine",
			category: "Health",
			expenseDate: "2026-12-05",
		},
	]);
});

it("handles Hinglish kal and quantity phrases via Gemini without inventing amounts", async () => {
	const fetcher = vi
		.spyOn(globalThis, "fetch")
		.mockResolvedValueOnce(
			Response.json({
				candidates: [
					{
						content: {
							parts: [
								{
									text: JSON.stringify({
										clarification: "",
										transactions: [
											{
												amount: "150",
												currency: "INR",
												description: "Khana",
												category: "Food",
												expenseDate: "2026-12-05",
											},
										],
									}),
								},
							],
						},
					},
				],
			}),
		)
		.mockResolvedValueOnce(
			Response.json({
				candidates: [
					{
						content: {
							parts: [
								{
									text: JSON.stringify({
										clarification: "",
										transactions: [
											{
												amount: "150",
												currency: "INR",
												description: "2 coffees",
												category: "Food",
												expenseDate: "2026-12-06",
											},
										],
									}),
								},
							],
						},
					},
				],
			}),
		);
	try {
		const cfg = { configured: true, apiKey: "test", model: "gemini-3.5-flash-lite" };
		const kalRows = await interpretExpenses("Maine kal 150 ka khana khaya.", "2026-12-06", cfg);
		expect(kalRows).toEqual([
			{
				amountMinor: 15000,
				description: "Khana",
				category: "Food",
				expenseDate: "2026-12-05",
			},
		]);
		const qtyRows = await interpretExpenses("Bought 2 coffees for 150", "2026-12-06", cfg);
		expect(qtyRows).toEqual([
			{
				amountMinor: 15000,
				description: "2 coffees",
				category: "Food",
				expenseDate: "2026-12-06",
			},
		]);
	} finally {
		fetcher.mockRestore();
	}
});
it.each([
	"Kal 500 kharch kiye",
	"some money on travel",
	"-45 cab",
	"0 bus",
	"80 bus tomorrow",
	"84 bus and an unknown amount for lunch",
	"Paid Rahul 500",
])("does not invent data for %s when provider is unavailable", async (text) => {
	await expect(parse(text)).rejects.toThrow();
});
import { vi } from "vite-plus/test";
import { nextLocalDayStart } from "@/lib/finance/dates";
it.each([
	["Asia/Kolkata", "2026-12-31T18:29:59Z", "2026-12-31T18:30:00Z"],
	["Asia/Kolkata", "2024-02-28T18:29:59Z", "2024-02-28T18:30:00Z"],
	["America/New_York", "2026-03-08T06:00:00Z", "2026-03-09T04:00:00Z"],
])("rolls the visible day over in %s from %s", (zone, now, next) =>
	expect(nextLocalDayStart(zone, new Date(now))).toBe(Date.parse(next)),
);
it("preserves Indian digit grouping and rejects negative Devanagari amounts", async () => {
	expect((await parse("₹1,23,456.78 cab"))[0].amountMinor).toBe(12345678);
	await expect(parse("-४५ cab")).rejects.toThrow("positive");
});
it("rejects a provider amount that is absent from the note", async () => {
	const fake = vi.spyOn(globalThis, "fetch").mockResolvedValue(
		Response.json({
			candidates: [
				{
					content: {
						parts: [
							{
								text: JSON.stringify({
									clarification: "",
									transactions: [
										{
											amount: "5000",
											currency: "INR",
											description: "Paid Rahul",
											category: "Other",
											expenseDate: "2026-12-06",
										},
									],
								}),
							},
						],
					},
				},
			],
		}),
	);
	try {
		await expect(
			interpretExpenses("Paid Rahul 500", "2026-12-06", {
				configured: true,
				apiKey: "test",
				model: "test",
			}),
		).rejects.toThrow("Check the amounts");
	} finally {
		fake.mockRestore();
	}
});
it("categorizes a spoken train fare with the configured Gemini backend", async () => {
	const fetcher = vi.spyOn(globalThis, "fetch").mockResolvedValue(
		Response.json({
			candidates: [
				{
					content: {
						parts: [
							{
								text: JSON.stringify({
									clarification: "",
									transactions: [
										{
											amount: "454",
											currency: "INR",
											description: "Train ticket",
											category: "Transport",
											expenseDate: "2026-12-06",
										},
									],
								}),
							},
						],
					},
				},
			],
		}),
	);
	try {
		const rows = await interpretExpenses(
			"454 rupees for train ticket",
			"2026-12-06",
			{ configured: true, apiKey: "test", model: "gemini-3.5-flash" },
			true,
		);
		expect(rows).toEqual([
			{
				amountMinor: 45400,
				description: "Train ticket",
				category: "Transport",
				expenseDate: "2026-12-06",
			},
		]);
		expect(fetcher).toHaveBeenCalledTimes(1);
	} finally {
		fetcher.mockRestore();
	}
});
