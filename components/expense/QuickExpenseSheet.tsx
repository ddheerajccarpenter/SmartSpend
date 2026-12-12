"use client";

import { useEffect, useRef, useState } from "react";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/finance/categories";
import { useFinance } from "@/lib/finance/client-context";
import { DEFAULT_TIMEZONE, getTodayDateInTimeZone, isValidIsoDate } from "@/lib/finance/dates";
import { paiseToEditableString, parseRupeesToPaise } from "@/lib/finance/money";
import type { ExpensePrefillDraft } from "@/lib/gemini/use-expense-ai";
import type { ExpenseRow } from "@/lib/supabase/types";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, CategorySelector, DateInput, TextField } from "@/components/ui/Inputs";
import { BottomSheet, Modal } from "@/components/ui/Modal";
import { ErrorState } from "@/components/ui/States";
import { CURRENCY_SYMBOL_MAP } from "@/lib/finance/preferences";

type QuickExpenseSheetProps = {
	open: boolean;
	onClose: () => void;
	initialText?: string;
	initialDraft?: ExpensePrefillDraft | null;
	editingExpense?: ExpenseRow | null;
	presentation?: "sheet" | "modal";
	onSaved?: () => void;
};

function generateRequestId(): string {
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return "00000000-0000-4000-8000-000000000000";
}

export function QuickExpenseSheet({
	open,
	onClose,
	initialText = "",
	initialDraft = null,
	editingExpense = null,
	presentation = "sheet",
	onSaved,
}: QuickExpenseSheetProps) {
	const { summary, preferences, createExpense, updateExpense } = useFinance();
	const defaultDate =
		summary?.todayDate ?? getTodayDateInTimeZone(summary?.profile.timezone ?? DEFAULT_TIMEZONE);
	const activeCurrency = preferences.displayCurrency ?? summary?.profile.currency ?? "INR";

	const [amount, setAmount] = useState("");
	const [description, setDescription] = useState(initialText);
	const [category, setCategory] = useState<ExpenseCategory>(EXPENSE_CATEGORIES[0].id);
	const [date, setDate] = useState<string>(defaultDate);
	const [showDateEditor, setShowDateEditor] = useState(false);
	const [transcriptNote, setTranscriptNote] = useState<string | null>(null);
	const [clientRequestId, setClientRequestId] = useState<string>(generateRequestId);
	const [submitting, setSubmitting] = useState(false);
	const [formError, setFormError] = useState<string | null>(null);
	const initKeyRef = useRef<string>("");

	useEffect(() => {
		if (!open) {
			initKeyRef.current = "";
			return;
		}
		const sessionKey = `${editingExpense?.id ?? "new"}::${initialText}::${initialDraft?.description ?? ""}`;
		if (initKeyRef.current === sessionKey) return;
		initKeyRef.current = sessionKey;

		setFormError(null);
		if (editingExpense) {
			setAmount(paiseToEditableString(editingExpense.amount_minor));
			setDescription(editingExpense.description);
			setCategory(editingExpense.category);
			setDate(editingExpense.expense_date);
			setShowDateEditor(editingExpense.expense_date !== defaultDate);
			setTranscriptNote(null);
		} else if (initialDraft) {
			const nextDate = initialDraft.expenseDate ?? defaultDate;
			setAmount(initialDraft.amount ?? "");
			setDescription(initialDraft.description ?? initialText);
			setCategory(initialDraft.category ?? EXPENSE_CATEGORIES[0].id);
			setDate(nextDate);
			setShowDateEditor(nextDate !== defaultDate);
			setTranscriptNote(initialDraft.transcript ?? null);
			setClientRequestId(generateRequestId());
		} else {
			setAmount("");
			setDescription(initialText);
			setCategory(EXPENSE_CATEGORIES[0].id);
			setDate(defaultDate);
			setShowDateEditor(false);
			setTranscriptNote(null);
			setClientRequestId(generateRequestId());
		}
	}, [open, editingExpense, initialText, initialDraft, defaultDate]);

	const Container = presentation === "modal" ? Modal : BottomSheet;

	const handleSubmit = async () => {
		if (submitting) return;
		setFormError(null);

		const amountMinor = parseRupeesToPaise(amount);
		if (amountMinor === null) {
			setFormError("Enter a valid positive amount (up to 2 decimal places).");
			return;
		}
		if (!isValidIsoDate(date)) {
			setFormError("Select a valid expense date.");
			return;
		}

		setSubmitting(true);
		try {
			if (editingExpense) {
				await updateExpense(editingExpense.id, {
					amountMinor: editingExpense.linked_commitment_id ? undefined : amountMinor,
					description: description.trim(),
					category,
					expenseDate: date,
				});
			} else {
				await createExpense({
					amountMinor,
					description: description.trim(),
					category,
					expenseDate: date,
					clientRequestId,
				});
			}
			onSaved?.();
			onClose();
		} catch (err) {
			setFormError(err instanceof Error ? err.message : "Unable to save expense.");
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<Container
			open={open}
			onClose={() => {
				if (!submitting) onClose();
			}}
			title={editingExpense ? "Edit expense" : "Add expense"}
			description={
				editingExpense?.linked_commitment_id
					? "Linked to a paid commitment. Amount cannot be edited directly."
					: "Recorded directly to your SmartSpend ledger."
			}
		>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					void handleSubmit();
				}}
				className="flex flex-col gap-4"
			>
				{transcriptNote ? (
					<div className="ss-surface-secondary rounded-2xl px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
						<span className="font-primary font-semibold text-[var(--text)]">Detected note: </span>
						&ldquo;{transcriptNote}&rdquo;
					</div>
				) : null}

				<AmountField
					label="Amount"
					currencySymbol={CURRENCY_SYMBOL_MAP[activeCurrency]}
					placeholder="0.00"
					value={amount}
					disabled={Boolean(editingExpense?.linked_commitment_id) || submitting}
					onChange={(event) => setAmount(event.target.value)}
					helperText="Supports numbers, 50k, 1.5 lakh, or 1 crore."
				/>

				<TextField
					label="Description (optional)"
					placeholder="₹80 auto fare"
					value={description}
					disabled={submitting}
					onChange={(event) => setDescription(event.target.value)}
					maxLength={240}
				/>

				<CategorySelector
					value={category}
					onChange={(val) => setCategory(val as ExpenseCategory)}
				/>

				{showDateEditor ? (
					<div className="flex flex-col gap-1.5">
						<DateInput
							label="Date"
							value={date}
							disabled={submitting}
							onChange={(event) => setDate(event.target.value)}
						/>
						<div className="flex justify-end">
							<SecondaryButton
								size="sm"
								type="button"
								onClick={() => {
									setDate(defaultDate);
									setShowDateEditor(false);
								}}
								className="!px-3 !text-xs min-h-11 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
							>
								Reset to today ({defaultDate})
							</SecondaryButton>
						</div>
					</div>
				) : (
					<div className="flex flex-wrap gap-2 items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs">
						<span className="text-[var(--text-muted)]">
							Date:{" "}
							<strong className="font-semibold text-[var(--text)]">
								{date === defaultDate ? "Today" : date}
							</strong>
						</span>
						<SecondaryButton
							size="sm"
							type="button"
							onClick={() => setShowDateEditor(true)}
							className="!px-3 !text-xs min-h-11 font-semibold text-[var(--text)] underline-offset-2 hover:underline"
						>
							Change date
						</SecondaryButton>
					</div>
				)}

				{formError ? <ErrorState title="Unable to save" description={formError} /> : null}

				<div className="ss-divider-top flex flex-wrap items-center justify-end gap-2 pt-4">
					<SecondaryButton size="sm" onClick={onClose} disabled={submitting}>
						Cancel
					</SecondaryButton>
					<PrimaryButton type="submit" size="sm" disabled={submitting}>
						{submitting ? "Saving..." : editingExpense ? "Save changes" : "Save expense"}
					</PrimaryButton>
				</div>
			</form>
		</Container>
	);
}
