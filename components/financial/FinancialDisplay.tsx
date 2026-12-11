import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import {
	faChartSimple,
	faCheck,
	faPen,
	faRotateLeft,
	faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";
import { GlassCard } from "@/components/liquid-glass";
import { IconButton } from "@/components/ui/Buttons";
import { EmptyState, StatusPill } from "@/components/ui/States";

type FinancialSummaryCardProps = {
	title: string;
	primaryValue?: string;
	emptyLabel: string;
	supportingText: string;
	action?: ReactNode;
};

export function FinancialSummaryCard({
	title,
	primaryValue,
	emptyLabel,
	supportingText,
	action,
}: FinancialSummaryCardProps) {
	return (
		<GlassCard className="rounded-[28px] p-5 sm:p-6">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<p className="font-primary text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
						{title}
					</p>
					{primaryValue ? (
						<p className="font-display tabular-nums mt-2 text-3xl font-bold text-[var(--text)] sm:text-4xl">
							{primaryValue}
						</p>
					) : (
						<p className="font-display mt-2 text-2xl font-bold text-[var(--text)] sm:text-3xl">
							{emptyLabel}
						</p>
					)}
					<p className="mt-1.5 text-xs text-[var(--text-muted)] sm:text-sm">{supportingText}</p>
				</div>
				{action ? <div className="shrink-0">{action}</div> : null}
			</div>
		</GlassCard>
	);
}

type BudgetProgressProps = {
	label: string;
	percent?: number | null;
	emptyText?: string;
};

export function BudgetProgress({
	label,
	percent = null,
	emptyText = "Set a monthly budget to see your spending progress.",
}: BudgetProgressProps) {
	const hasValue = typeof percent === "number" && Number.isFinite(percent);
	const clamped = hasValue ? Math.max(0, Math.min(100, percent)) : 0;
	const budgetState =
		clamped >= 100
			? { label: "Limit reached", color: "#c44545" }
			: clamped >= 80
				? { label: "Near limit", color: "#ac861c" }
				: { label: "Within budget", color: "#39865c" };

	return (
		<GlassCard className="rounded-2xl p-4">
			<div className="flex items-center justify-between gap-3">
				<span className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
					{label}
				</span>
				<span className="tabular-nums text-xs text-[var(--text-muted)]">
					{hasValue ? `${budgetState.label} · ${Math.floor(percent)}%` : "Not set"}
				</span>
			</div>
			<div
				role="progressbar"
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={hasValue ? clamped : undefined}
				className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]/90"
			>
				{hasValue ? (
					<div
						className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-[var(--ease-tactile)]"
						style={{
							width: `${clamped}%`,
							backgroundColor: budgetState.color,
						}}
					/>
				) : null}
			</div>
			{!hasValue ? <p className="mt-2 text-xs text-[var(--text-muted)]">{emptyText}</p> : null}
		</GlassCard>
	);
}

type SummaryMetricProps = {
	label: string;
	value?: string;
	emptyLabel?: string;
	icon?: IconDefinition;
};

export function SummaryMetric({ label, value, emptyLabel = "—", icon }: SummaryMetricProps) {
	return (
		<div className="ss-surface min-w-0 rounded-2xl p-3.5 sm:p-4">
			<div className="flex items-center justify-between gap-2">
				<span className="font-primary truncate text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
					{label}
				</span>
				{icon ? (
					<span aria-hidden="true" className="shrink-0 text-xs text-[var(--text-muted)]">
						<FontAwesomeIcon icon={icon} />
					</span>
				) : null}
			</div>
			<p className="font-display tabular-nums mt-2 truncate text-lg font-bold text-[var(--text)] sm:text-xl">
				{value ?? emptyLabel}
			</p>
		</div>
	);
}

type TransactionRowProps = {
	icon: IconDefinition;
	description: string;
	date: string;
	amount: string;
	categoryLabel?: string;
	onEdit?: () => void;
	onDelete?: () => void;
};

export function TransactionRow({
	icon,
	description,
	date,
	amount,
	categoryLabel,
	onEdit,
	onDelete,
}: TransactionRowProps) {
	return (
		<div className="ss-surface ss-card-interactive ss-row-enter flex w-full min-w-0 items-center justify-between gap-2 rounded-2xl px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
			<div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
				<span
					aria-hidden="true"
					className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)]/80 text-xs text-[var(--text)] sm:h-10 sm:w-10 sm:text-sm"
				>
					<FontAwesomeIcon icon={icon} />
				</span>
				<div className="min-w-0 flex-1">
					<p className="truncate text-sm font-medium text-[var(--text)]">{description}</p>
					<p className="tabular-nums truncate text-xs text-[var(--text-muted)]">
						{categoryLabel ? `${categoryLabel} · ` : ""}
						{date}
					</p>
				</div>
			</div>
			<div className="flex shrink-0 items-center gap-1 sm:gap-2">
				<span className="font-primary tabular-nums text-xs font-semibold text-[var(--text)] sm:text-sm">
					{amount}
				</span>
				{onEdit ? (
					<IconButton
						lightweight
						icon={faPen}
						label={`Edit ${description}`}
						size="sm"
						onClick={onEdit}
					/>
				) : null}
				{onDelete ? (
					<IconButton
						lightweight
						icon={faTrash}
						label={`Delete ${description}`}
						size="sm"
						onClick={onDelete}
					/>
				) : null}
			</div>
		</div>
	);
}

type CommitmentRowProps = {
	label: string;
	icon: IconDefinition;
	status?: "Unpaid" | "Paid";
	amountLabel?: string;
	subtitle?: string;
	onPay?: () => void;
	onUnpay?: () => void;
	onEdit?: () => void;
	onDelete?: () => void;
	busy?: boolean;
};

export function CommitmentRow({
	label,
	icon,
	status = "Unpaid",
	amountLabel = "Not set",
	subtitle,
	onPay,
	onUnpay,
	onEdit,
	onDelete,
	busy = false,
}: CommitmentRowProps) {
	return (
		<div className="ss-surface ss-card-interactive ss-row-enter flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
			<div className="flex min-w-0 items-center gap-3">
				<span
					aria-hidden="true"
					className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)]/80 text-xs text-[var(--text)]"
				>
					<FontAwesomeIcon icon={icon} />
				</span>
				<div className="min-w-0">
					<p className="font-primary truncate text-xs font-semibold uppercase tracking-wide text-[var(--text)]">
						{label}
					</p>
					<p className="tabular-nums text-xs text-[var(--text-muted)]">
						{amountLabel}
						{subtitle ? ` · ${subtitle}` : ""}
					</p>
				</div>
			</div>
			<div className="flex shrink-0 items-center gap-1.5">
				<StatusPill tone={status === "Paid" ? "positive" : "neutral"}>{status}</StatusPill>
				{status === "Unpaid" && onPay ? (
					<IconButton
						lightweight
						icon={faCheck}
						label={`Mark ${label} as paid`}
						variant="accent"
						size="sm"
						disabled={busy}
						onClick={onPay}
					/>
				) : null}
				{status === "Paid" && onUnpay ? (
					<IconButton
						lightweight
						icon={faRotateLeft}
						label={`Reverse payment for ${label}`}
						size="sm"
						disabled={busy}
						onClick={onUnpay}
					/>
				) : null}
				{onEdit ? (
					<IconButton
						lightweight
						icon={faPen}
						label={`Edit ${label}`}
						size="sm"
						disabled={busy}
						onClick={onEdit}
					/>
				) : null}
				{status === "Unpaid" && onDelete ? (
					<IconButton
						lightweight
						icon={faTrash}
						label={`Delete ${label}`}
						size="sm"
						disabled={busy}
						onClick={onDelete}
					/>
				) : null}
			</div>
		</div>
	);
}

type CategoryChartContainerProps = {
	title: string;
	subtitle?: string;
	hasData?: boolean;
	emptyTitle?: string;
	emptyDescription?: string;
	children?: ReactNode;
};

export function CategoryChartContainer({
	title,
	subtitle,
	hasData = false,
	emptyTitle = "No chart data yet",
	emptyDescription = "Category breakdowns appear once you record expenses.",
	children,
}: CategoryChartContainerProps) {
	return (
		<GlassCard className="rounded-[28px] p-5">
			<div className="mb-4 border-b border-[var(--border)] pb-3">
				<h3 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
					{title}
				</h3>
				{subtitle ? <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p> : null}
			</div>
			{hasData && children ? (
				children
			) : (
				<EmptyState icon={faChartSimple} title={emptyTitle} description={emptyDescription} />
			)}
		</GlassCard>
	);
}
