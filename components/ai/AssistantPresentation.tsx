import {
	faArrowRight,
	faRotateRight,
	faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useId } from "react";
import type { FormEvent } from "react";
import { GlassButton, GlassCard, GlassLayer } from "@/components/liquid-glass";
import { IconButton, SecondaryButton } from "@/components/ui/Buttons";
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
			data-glass-host=""
			onSubmit={(event) => {
				event.preventDefault();
				onSubmit?.(event);
			}}
			className="flex items-center gap-2 rounded-full border border-black/10 bg-white/70 p-1.5 pl-4 shadow-sm backdrop-blur-md focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] dark:border-white/15 dark:bg-neutral-900/70"
		>
			<GlassLayer material="clear" tint={0.74} blur={3.5} swell={false} />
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
				<SecondaryButton size="sm" onClick={onCancel}>
					Cancel
				</SecondaryButton>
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
		<GlassButton
			type="button"
			material={selected ? "tinted" : "clear"}
			tint={0.68}
			size="sm"
			tempo="quick"
			disabled={disabled}
			onClick={() => onSelect(label)}
			className={`min-h-10 px-3.5 py-1.5 text-left text-xs font-medium ${
				selected ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
			}`}
		>
			{label}
		</GlassButton>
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
		<GlassCard className="rounded-[28px] p-4 sm:p-5">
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
		</GlassCard>
	);
}

type AssistantMessageProps = {
	role: "user" | "assistant";
	content: string;
	highlights?: string[];
};

export function AssistantMessage({ role, content, highlights }: AssistantMessageProps) {
	return (
		<GlassCard
			material={role === "user" ? "tinted" : "clear"}
			tint={0.78}
			blur={3.5}
			className={`ss-row-enter rounded-2xl p-3.5 text-xs leading-relaxed ${
				role === "user"
					? "ml-auto max-w-[85%] bg-[var(--accent)] text-[var(--accent-fg)]"
					: "mr-auto max-w-[92%] text-[var(--text)]"
			}`}
		>
			<p>{content}</p>
			{highlights && highlights.length > 0 ? (
				<div className="mt-2.5 flex flex-wrap gap-1.5">
					{highlights.map((item) => (
						<span
							key={item}
							className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-2.5 py-0.5 text-[11px] font-medium text-[var(--text)]"
						>
							{item}
						</span>
					))}
				</div>
			) : null}
		</GlassCard>
	);
}
