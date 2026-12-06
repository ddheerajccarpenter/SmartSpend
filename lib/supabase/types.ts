import type { ExpenseCategory } from "@/lib/finance/categories";

export type ProfileRow = {
	id: string;
	display_name: string;
	currency: "INR";
	timezone: string;
	created_at: string;
	updated_at: string;
};

export type ExpenseRow = {
	id: string;
	user_id: string;
	amount_minor: number;
	description: string;
	category: ExpenseCategory;
	expense_date: string;
	source: "manual" | "ai_text" | "ai_voice" | "commitment";
	client_request_id: string | null;
	linked_commitment_id: string | null;
	created_at: string;
	updated_at: string;
};

export type MonthlyBudgetRow = {
	id: string;
	user_id: string;
	period_month: string;
	amount_minor: number;
	created_at: string;
	updated_at: string;
};

export type CommitmentRow = {
	id: string;
	user_id: string;
	period_month: string;
	name: string;
	amount_minor: number;
	category: ExpenseCategory;
	due_date: string;
	status: "unpaid" | "paid";
	paid_expense_id: string | null;
	created_at: string;
	updated_at: string;
};
