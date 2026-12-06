"use client";

import { EXPENSE_CATEGORIES } from "@/lib/tokens";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { InputHTMLAttributes } from "react";
import { useId } from "react";

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
	label: string;
	helperText?: string;
	errorText?: string;
};

export function TextField({
	label,
	helperText,
	errorText,
	id,
	className = "",
	...props
}: TextFieldProps) {
	const generatedId = useId();
	const inputId = id ?? generatedId;

	return (
		<div className="flex flex-col gap-1.5">
			<label
				htmlFor={inputId}
				className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
			>
				{label}
			</label>
			<input
				id={inputId}
				aria-invalid={Boolean(errorText) || undefined}
				className={`ss-focus min-h-11 w-full rounded-2xl border bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:opacity-60 ${
					errorText ? "border-[var(--danger)]" : "border-[var(--border)]"
				} ${className}`}
				{...props}
			/>
			{errorText ? (
				<p role="alert" className="text-xs text-[var(--danger)]">
					{errorText}
				</p>
			) : helperText ? (
				<p className="text-xs text-[var(--text-muted)]">{helperText}</p>
			) : null}
		</div>
	);
}

type AmountFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode"> & {
	label: string;
	currencySymbol?: string;
	helperText?: string;
};

export function AmountField({
	label,
	currencySymbol = "₹",
	helperText,
	id,
	className = "",
	...props
}: AmountFieldProps) {
	const generatedId = useId();
	const inputId = id ?? generatedId;

	return (
		<div className="flex flex-col gap-1.5">
			<label
				htmlFor={inputId}
				className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
			>
				{label}
			</label>
			<div className="flex min-h-12 items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]">
				<span
					aria-hidden="true"
					className="font-display mr-2 text-lg font-bold text-[var(--text-muted)]"
				>
					{currencySymbol}
				</span>
				<input
					id={inputId}
					type="text"
					inputMode="decimal"
					className={`tabular-nums font-display w-full bg-transparent py-2 text-xl font-bold text-[var(--text)] outline-none placeholder:text-[var(--text-muted)] ${className}`}
					{...props}
				/>
			</div>
			{helperText ? <p className="text-xs text-[var(--text-muted)]">{helperText}</p> : null}
		</div>
	);
}

type DateInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
	label: string;
};

export function DateInput({ label, id, className = "", ...props }: DateInputProps) {
	const generatedId = useId();
	const inputId = id ?? generatedId;

	return (
		<div className="flex flex-col gap-1.5">
			<label
				htmlFor={inputId}
				className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
			>
				{label}
			</label>
			<input
				id={inputId}
				type="date"
				className={`ss-focus tabular-nums min-h-11 w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--text)] ${className}`}
				{...props}
			/>
		</div>
	);
}

type CategorySelectorProps = {
	label?: string;
	value: string;
	onChange: (categoryId: string) => void;
};

export function CategorySelector({ label = "Category", value, onChange }: CategorySelectorProps) {
	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
				{label}
			</legend>
			<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
				{EXPENSE_CATEGORIES.map((category) => {
					const active = category.id === value;
					return (
						<button
							key={category.id}
							type="button"
							aria-pressed={active}
							onClick={() => onChange(category.id)}
							className={`ss-pressable ss-focus flex min-h-11 items-center justify-center gap-2 rounded-full border px-3 py-2 text-xs font-medium ${
								active
									? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
									: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
							}`}
						>
							<FontAwesomeIcon
								icon={category.icon}
								className={`text-xs transition-transform duration-150 ${active ? "scale-110" : ""}`}
							/>
							<span className="font-primary">{category.label}</span>
						</button>
					);
				})}
			</div>
		</fieldset>
	);
}
