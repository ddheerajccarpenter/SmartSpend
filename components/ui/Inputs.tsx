"use client";

import { EXPENSE_CATEGORIES } from "@/lib/tokens";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ChangeEvent, InputHTMLAttributes } from "react";
import { useId } from "react";
import { GlassButton, GlassLayer } from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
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
	value,
	defaultValue,
	onChange,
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
			<GlassInput
				id={inputId}
				size="lg"
				clearable
				clearLabel={`Clear ${label}`}
				aria-invalid={Boolean(errorText) || undefined}
				value={value === undefined ? undefined : String(value)}
				defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
				onChange={onChange}
				onValueChange={(next, details) => {
					if (details.reason === "clear-press" && onChange) {
						onChange({
							target: { value: next },
							currentTarget: { value: next },
						} as ChangeEvent<HTMLInputElement>);
					}
				}}
				className={`w-full ${errorText ? "ring-1 ring-[var(--danger)]" : ""} ${className}`}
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

type AmountFieldProps = Omit<
	InputHTMLAttributes<HTMLInputElement>,
	"type" | "inputMode" | "size"
> & {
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
	value,
	defaultValue,
	onChange,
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
			<GlassInput
				id={inputId}
				type="text"
				inputMode="decimal"
				size="lg"
				clearable
				clearLabel={`Clear ${label}`}
				start={
					<span aria-hidden="true" className="font-display text-lg font-bold">
						{currencySymbol}
					</span>
				}
				value={value === undefined ? undefined : String(value)}
				defaultValue={defaultValue === undefined ? undefined : String(defaultValue)}
				onChange={onChange}
				onValueChange={(next, details) => {
					if (details.reason === "clear-press" && onChange) {
						onChange({
							target: { value: next },
							currentTarget: { value: next },
						} as ChangeEvent<HTMLInputElement>);
					}
				}}
				className="w-full"
				inputClassName={`tabular-nums font-display text-xl font-bold ${className}`}
				{...props}
			/>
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
			<div
				data-glass-host=""
				className="relative flex min-h-12 w-full items-center rounded-full border border-black/10 bg-white/70 px-4 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70"
			>
				<GlassLayer material="clear" tint={0.74} blur={3.5} swell={false} />
				<input
					id={inputId}
					type="date"
					className={`ss-focus tabular-nums w-full bg-transparent py-2 text-sm font-medium text-[var(--text)] outline-none ${className}`}
					{...props}
				/>
			</div>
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
						<GlassButton
							key={category.id}
							type="button"
							material={active ? "tinted" : "clear"}
							tint={0.72}
							size="md"
							tempo="quick"
							aria-pressed={active}
							onClick={() => onChange(category.id)}
							className={`w-full px-3 text-xs ${
								active ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "text-[var(--text)]"
							}`}
						>
							<FontAwesomeIcon
								icon={category.icon}
								className={`text-xs transition-transform duration-150 ${active ? "scale-110" : ""}`}
							/>
							<span className="font-primary">{category.label}</span>
						</GlassButton>
					);
				})}
			</div>
		</fieldset>
	);
}
