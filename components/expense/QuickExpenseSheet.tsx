"use client";

import { useEffect, useState } from "react";
import { EXPENSE_CATEGORIES } from "@/lib/tokens";
import { BottomSheet, Modal } from "@/components/ui/Modal";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { AmountField, CategorySelector, DateInput, TextField } from "@/components/ui/Inputs";
import { StatusPill } from "@/components/ui/States";

type QuickExpenseSheetProps = {
	open: boolean;
	onClose: () => void;
	initialText?: string;
	presentation?: "sheet" | "modal";
};

function getTodayIso(): string {
	return new Date().toISOString().slice(0, 10);
}

export function QuickExpenseSheet({
	open,
	onClose,
	initialText = "",
	presentation = "sheet",
}: QuickExpenseSheetProps) {
	const [amount, setAmount] = useState("");
	const [description, setDescription] = useState(initialText);
	const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0].id);
	const [date, setDate] = useState<string>(getTodayIso);

	useEffect(() => {
		if (open) {
			setDescription(initialText);
		}
	}, [open, initialText]);

	const Container = presentation === "modal" ? Modal : BottomSheet;

	return (
		<Container
			open={open}
			onClose={onClose}
			title="Add expense"
			description="Phase 1 entry layout. Saving connects to Supabase in Phase 2."
		>
			<form
				onSubmit={(event) => {
					event.preventDefault();
				}}
				className="flex flex-col gap-4"
			>
				<AmountField
					label="Amount"
					placeholder="0.00"
					value={amount}
					onChange={(event) => setAmount(event.target.value)}
					helperText="Enter an amount using the numeric keypad."
				/>

				<TextField
					label="Description (optional)"
					placeholder="₹80 auto fare"
					value={description}
					onChange={(event) => setDescription(event.target.value)}
					helperText="Natural-language parsing connects to Gemini in Phase 3."
				/>

				<CategorySelector value={category} onChange={setCategory} />

				<DateInput label="Date" value={date} onChange={(event) => setDate(event.target.value)} />

				<div className="ss-divider-top flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
					<StatusPill tone="warning">Awaiting Phase 2 Data Layer</StatusPill>
					<div className="flex items-center justify-end gap-2">
						<SecondaryButton size="sm" onClick={onClose}>
							Close
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled>
							Save expense
						</PrimaryButton>
					</div>
				</div>
			</form>
		</Container>
	);
}
