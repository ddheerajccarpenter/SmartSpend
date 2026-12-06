import {
	getUserCategoryRules,
	getUserPreferences,
	getUserRecurringRules,
	getUserSavingsGoals,
	getUserWallets,
} from "@/lib/server/user-state-store";
import { requireAuthenticatedRoute, sanitizeSupabaseError } from "@/lib/supabase/api-helpers";
import type { CommitmentRow, ExpenseRow, MonthlyBudgetRow } from "@/lib/supabase/types";

function escapeCsvCell(value: string): string {
	// Guard against CSV formula injection in spreadsheet tools.
	const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
	if (/[",\n\r]/.test(safe)) {
		return `"${safe.replaceAll('"', '""')}"`;
	}
	return safe;
}

export async function GET(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		strictAuth: true,
		rateLimitScope: "export",
		op: "export.download",
	});
	if (auth instanceof Response) return auth;

	const url = new URL(request.url);
	const format = url.searchParams.get("format") === "json" ? "json" : "csv";

	const [expensesRes, budgetsRes, commitmentsRes, preferences, recurring, goals, rules, wallets] =
		await Promise.all([
			auth.supabase
				.from("expenses")
				.select("*")
				.eq("user_id", auth.user.id)
				.order("expense_date", { ascending: false })
				.order("created_at", { ascending: false })
				.limit(2500),
			auth.supabase
				.from("monthly_budgets")
				.select("*")
				.eq("user_id", auth.user.id)
				.order("period_month", { ascending: false })
				.limit(120),
			auth.supabase
				.from("commitments")
				.select("*")
				.eq("user_id", auth.user.id)
				.order("due_date", { ascending: false })
				.limit(500),
			getUserPreferences(auth.user.id),
			getUserRecurringRules(auth.user.id),
			getUserSavingsGoals(auth.user.id),
			getUserCategoryRules(auth.user.id),
			getUserWallets(auth.user.id),
		]);

	const dbErr = expensesRes.error || budgetsRes.error || commitmentsRes.error;
	if (dbErr) {
		const mapped = sanitizeSupabaseError(dbErr, "Unable to export financial records.");
		return auth.json({ error: mapped.message }, mapped.status);
	}

	const expenses = (expensesRes.data ?? []) as ExpenseRow[];
	const budgets = (budgetsRes.data ?? []) as MonthlyBudgetRow[];
	const commitments = (commitmentsRes.data ?? []) as CommitmentRow[];

	const todayStamp = new Date().toISOString().slice(0, 10);

	if (format === "json") {
		const payload = {
			exportedAt: new Date().toISOString(),
			ledgerCurrency: "INR",
			preferences,
			expenses: expenses.map((e) => ({
				id: e.id,
				date: e.expense_date,
				description: e.description,
				category: e.category,
				amountMinor: e.amount_minor,
				amountInr: Number((e.amount_minor / 100).toFixed(2)),
				source: e.source,
			})),
			monthlyBudgets: budgets.map((b) => ({
				periodMonth: b.period_month,
				amountMinor: b.amount_minor,
				amountInr: Number((b.amount_minor / 100).toFixed(2)),
			})),
			commitments: commitments.map((c) => ({
				id: c.id,
				periodMonth: c.period_month,
				name: c.name,
				category: c.category,
				dueDate: c.due_date,
				status: c.status,
				amountMinor: c.amount_minor,
				amountInr: Number((c.amount_minor / 100).toFixed(2)),
			})),
			recurring,
			savingsGoals: goals,
			categoryRules: rules,
			wallets,
		};

		return new Response(JSON.stringify(payload, null, 2), {
			status: 200,
			headers: {
				"Content-Type": "application/json; charset=utf-8",
				"Content-Disposition": `attachment; filename="smartspend-export-${todayStamp}.json"`,
				"Cache-Control": "private, no-store, max-age=0",
				"X-Content-Type-Options": "nosniff",
			},
		});
	}

	const header = ["Date", "Description", "Category", "Amount (INR)", "Source"];
	const rows = expenses.map((row) =>
		[
			row.expense_date,
			escapeCsvCell(row.description || row.category),
			escapeCsvCell(row.category),
			(row.amount_minor / 100).toFixed(2),
			row.source,
		].join(","),
	);
	const csv = [header.join(","), ...rows].join("\n");

	return new Response(csv, {
		status: 200,
		headers: {
			"Content-Type": "text/csv; charset=utf-8",
			"Content-Disposition": `attachment; filename="smartspend-expenses-${todayStamp}.csv"`,
			"Cache-Control": "private, no-store, max-age=0",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
