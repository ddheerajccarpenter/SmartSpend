import { faArrowRight, faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useId } from "react";
import type { FormEvent } from "react";
import { IconButton } from "@/components/ui/Buttons";
import { StatusPill } from "@/components/ui/States";

type AssistantInputProps = {
	value: string;
	onChange: (value: string) => void;
	onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
	placeholder?: string;
	disabled?: boolean;
};

export function AssistantInput({
	value,
	onChange,
	onSubmit,
	placeholder = "Ask about your SmartSpend budget or spending...",
	disabled = true,
}: AssistantInputProps) {
	const inputId = useId();

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit?.(event);
			}}
			className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 pl-4"
		>
			<span aria-hidden="true" className="text-xs text-[var(--text-muted)]">
				<FontAwesomeIcon icon={faWandMagicSparkles} />
			</span>
			<label htmlFor={inputId} className="sr-only">
				Ask SmartSpend
			</label>
			<input
				id={inputId}
				type="text"
				value={value}
				onChange={(event) => onChange(event.target.value)}
				placeholder={placeholder}
				className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
			/>
			<IconButton
				type="submit"
				icon={faArrowRight}
				label="Send question (Awaiting Phase 3 Gemini integration)"
				variant="accent"
				size="sm"
				disabled={disabled}
			/>
		</form>
	);
}

type SuggestionChipProps = {
	label: string;
	onSelect: (label: string) => void;
	selected?: boolean;
};

export function SuggestionChip({ label, onSelect, selected = false }: SuggestionChipProps) {
	return (
		<button
			type="button"
			onClick={() => onSelect(label)}
			className={`ss-pressable ss-focus min-h-10 rounded-full border px-3.5 py-1.5 text-left text-xs font-medium ${
				selected
					? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
					: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
			}`}
		>
			{label}
		</button>
	);
}

type InsightCardProps = {
	title: string;
	description: string;
	statusLabel?: string;
};

export function InsightCard({
	title,
	description,
	statusLabel = "Awaiting Phase 3",
}: InsightCardProps) {
	return (
		<div className="ss-surface rounded-2xl p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
					{title}
				</p>
				<StatusPill>{statusLabel}</StatusPill>
			</div>
			<p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>
		</div>
	);
}

type AssistantMessageProps = {
	role: "user" | "assistant";
	content: string;
};

export function AssistantMessage({ role, content }: AssistantMessageProps) {
	return (
		<div
			className={`rounded-2xl border p-3.5 text-xs leading-relaxed ${
				role === "user"
					? "ml-auto max-w-[85%] border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
					: "mr-auto max-w-[90%] border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]"
			}`}
		>
			{content}
		</div>
	);
}
