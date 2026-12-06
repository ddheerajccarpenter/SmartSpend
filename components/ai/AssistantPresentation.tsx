import {
	faArrowRight,
	faRotateRight,
	faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useId } from "react";
import type { FormEvent } from "react";
import { IconButton } from "@/components/ui/Buttons";
import { ErrorState, LoadingSkeleton, StatusPill } from "@/components/ui/States";

type AssistantInputProps = {
	value: string;
	onChange: (value: string) => void;
	onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
	onCancel?: () => void;
	placeholder?: string;
	disabled?: boolean;
	loading?: boolean;
};

export function AssistantInput({
	value,
	onChange,
	onSubmit,
	onCancel,
	placeholder = "Ask about your SmartSpend budget or spending...",
	disabled = false,
	loading = false,
}: AssistantInputProps) {
	const inputId = useId();

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit?.(event);
			}}
			className="flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5 pl-4 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]"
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
				disabled={disabled || loading}
				onChange={(event) => onChange(event.target.value)}
				placeholder={placeholder}
				className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
			/>
			{loading && onCancel ? (
				<button
					type="button"
					onClick={onCancel}
					className="ss-pressable ss-focus font-primary min-h-9 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-[11px] font-semibold text-[var(--text)]"
				>
					Cancel
				</button>
			) : (
				<IconButton
					type="submit"
					icon={faArrowRight}
					label={loading ? "Sending question" : "Send question"}
					variant="accent"
					size="sm"
					disabled={disabled || loading || !value.trim()}
				/>
			)}
		</form>
	);
}

type SuggestionChipProps = {
	label: string;
	onSelect: (label: string) => void;
	selected?: boolean;
	disabled?: boolean;
};

export function SuggestionChip({
	label,
	onSelect,
	selected = false,
	disabled = false,
}: SuggestionChipProps) {
	return (
		<button
			type="button"
			disabled={disabled}
			onClick={() => onSelect(label)}
			className={`ss-pressable ss-focus min-h-10 rounded-full border px-3.5 py-1.5 text-left text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 ${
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
	statusTone?: "neutral" | "positive" | "warning";
	observations?: string[];
	timestampLabel?: string;
	loading?: boolean;
	error?: string | null;
	onRefresh?: () => void;
};

export function InsightCard({
	title,
	description,
	statusLabel = "Ready",
	statusTone = "neutral",
	observations,
	timestampLabel,
	loading = false,
	error = null,
	onRefresh,
}: InsightCardProps) {
	return (
		<div className="ss-surface rounded-2xl p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<p className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
					{title}
				</p>
				<div className="flex items-center gap-2">
					<StatusPill tone={statusTone}>{statusLabel}</StatusPill>
					{onRefresh ? (
						<IconButton
							icon={faRotateRight}
							label="Refresh observations"
							size="sm"
							variant="ghost"
							disabled={loading}
							onClick={onRefresh}
						/>
					) : null}
				</div>
			</div>

			{loading && (!observations || observations.length === 0) ? (
				<div className="mt-3">
					<LoadingSkeleton rows={2} label="Loading spending observations" />
				</div>
			) : error ? (
				<div className="mt-3">
					<ErrorState title="Observations unavailable" description={error} />
				</div>
			) : (
				<>
					<p className="mt-2 text-xs font-medium leading-relaxed text-[var(--text)]">
						{description}
					</p>
					{observations && observations.length > 0 ? (
						<ul className="mt-2.5 flex flex-col gap-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
							{observations.map((point) => (
								<li key={point} className="flex items-start gap-2">
									<span
										aria-hidden="true"
										className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--text-muted)]"
									/>
									<span>{point}</span>
								</li>
							))}
						</ul>
					) : null}
					{timestampLabel ? (
						<p className="mt-3 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--text-muted)]">
							{timestampLabel}
						</p>
					) : null}
				</>
			)}
		</div>
	);
}

type AssistantMessageProps = {
	role: "user" | "assistant";
	content: string;
	highlights?: string[];
};

export function AssistantMessage({ role, content, highlights }: AssistantMessageProps) {
	return (
		<div
			className={`ss-row-enter rounded-2xl border p-3.5 text-xs leading-relaxed ${
				role === "user"
					? "ml-auto max-w-[85%] border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
					: "mr-auto max-w-[92%] border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)]"
			}`}
		>
			<p>{content}</p>
			{highlights && highlights.length > 0 ? (
				<div className="mt-2.5 flex flex-wrap gap-1.5">
					{highlights.map((item) => (
						<span
							key={item}
							className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text)]"
						>
							{item}
						</span>
					))}
				</div>
			) : null}
		</div>
	);
}
