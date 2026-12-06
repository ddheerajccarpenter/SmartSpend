import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";

type SectionHeaderProps = {
	title: string;
	subtitle?: string;
	action?: ReactNode;
};

export function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
	return (
		<div className="flex flex-wrap items-center justify-between gap-3">
			<div className="min-w-0">
				<h2 className="font-primary text-sm font-bold uppercase tracking-wide text-[var(--text)]">
					{title}
				</h2>
				{subtitle ? <p className="mt-0.5 text-xs text-[var(--text-muted)]">{subtitle}</p> : null}
			</div>
			{action ? <div className="shrink-0">{action}</div> : null}
		</div>
	);
}

type StatusPillProps = {
	children: ReactNode;
	tone?: "neutral" | "warning" | "positive" | "danger";
};

export function StatusPill({ children, tone = "neutral" }: StatusPillProps) {
	const toneClass =
		tone === "warning"
			? "border-transparent bg-[var(--warning-soft)] text-[var(--warning)]"
			: tone === "positive"
				? "border-transparent bg-[var(--positive-soft)] text-[var(--positive)]"
				: tone === "danger"
					? "border-transparent bg-[var(--danger-soft)] text-[var(--danger)]"
					: "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]";

	return (
		<span
			className={`font-primary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${toneClass}`}
		>
			{children}
		</span>
	);
}

type EmptyStateProps = {
	icon?: IconDefinition;
	title: string;
	description: string;
	action?: ReactNode;
};

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
	return (
		<div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-dashed)] bg-[var(--surface)] px-5 py-8 text-center">
			{icon ? (
				<span
					aria-hidden="true"
					className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-base text-[var(--text-muted)]"
				>
					<FontAwesomeIcon icon={icon} />
				</span>
			) : null}
			<p className="font-primary text-sm font-semibold text-[var(--text)]">{title}</p>
			<p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
				{description}
			</p>
			{action ? <div className="mt-4">{action}</div> : null}
		</div>
	);
}

type LoadingSkeletonProps = {
	rows?: number;
	label?: string;
};

export function LoadingSkeleton({ rows = 3, label = "Loading content" }: LoadingSkeletonProps) {
	return (
		<div role="status" aria-label={label} className="flex flex-col gap-2.5">
			{Array.from({ length: rows }).map((_, index) => (
				<div
					key={index}
					className="flex items-center justify-between gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
				>
					<div className="flex items-center gap-3">
						<span className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-[var(--surface-2)]" />
						<div className="flex flex-col gap-1.5">
							<span className="h-3.5 w-28 animate-pulse rounded-full bg-[var(--surface-2)]" />
							<span className="h-2.5 w-20 animate-pulse rounded-full bg-[var(--surface-2)]" />
						</div>
					</div>
					<span className="h-4 w-14 animate-pulse rounded-full bg-[var(--surface-2)]" />
				</div>
			))}
		</div>
	);
}

type ErrorStateProps = {
	title: string;
	description: string;
	action?: ReactNode;
};

export function ErrorState({ title, description, action }: ErrorStateProps) {
	return (
		<div
			role="alert"
			className="flex flex-col items-start gap-3 rounded-2xl border border-[var(--danger)] bg-[var(--danger-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
		>
			<div className="flex items-start gap-3">
				<span aria-hidden="true" className="mt-0.5 text-base text-[var(--danger)]">
					<FontAwesomeIcon icon={faCircleExclamation} />
				</span>
				<div>
					<p className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--danger)]">
						{title}
					</p>
					<p className="mt-0.5 text-xs text-[var(--text)]">{description}</p>
				</div>
			</div>
			{action ? <div className="shrink-0">{action}</div> : null}
		</div>
	);
}
