import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { faCircleExclamation } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";
import { GlassCard } from "@/components/liquid-glass";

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
			? "border-[var(--warning)]/25 bg-[var(--warning-soft)] text-[var(--warning)]"
			: tone === "positive"
				? "border-[var(--positive)]/25 bg-[var(--positive-soft)] text-[var(--positive)]"
				: tone === "danger"
					? "border-[var(--danger)]/25 bg-[var(--danger-soft)] text-[var(--danger)]"
					: "border-[var(--border)] bg-[var(--surface-2)]/80 text-[var(--text-muted)]";

	return (
		<span
			className={`font-primary inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wide backdrop-blur-sm ${toneClass}`}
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
		<GlassCard
			tint={0.78}
			blur={4}
			className="ss-row-enter flex flex-col items-center justify-center rounded-3xl px-5 py-8 text-center"
		>
			{icon ? (
				<span
					aria-hidden="true"
					className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)]/70 text-base text-[var(--text-muted)]"
				>
					<FontAwesomeIcon icon={icon} />
				</span>
			) : null}
			<p className="font-primary text-sm font-semibold text-[var(--text)]">{title}</p>
			<p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
				{description}
			</p>
			{action ? <div className="mt-4">{action}</div> : null}
		</GlassCard>
	);
}

export type SkeletonVariant = "list" | "home" | "activity" | "budget" | "insights" | "settings";

export function skeletonVariantForPath(pathname: string): SkeletonVariant {
	if (pathname.startsWith("/activity")) return "activity";
	if (pathname.startsWith("/budget")) return "budget";
	if (pathname.startsWith("/insights")) return "insights";
	if (pathname.startsWith("/settings")) return "settings";
	if (pathname.startsWith("/home")) return "home";
	return "list";
}

function SkeletonRowList({ rows }: { rows: number }) {
	return (
		<div className="flex w-full min-w-0 flex-col gap-2.5">
			{Array.from({ length: rows }).map((_, index) => (
				<GlassCard
					key={index}
					tint={0.8}
					blur={3}
					style={{ "--stagger-index": index } as React.CSSProperties}
					className="ss-stagger-item flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl px-3.5 py-3.5 sm:px-4"
				>
					<div className="flex min-w-0 items-center gap-3">
						<span className="ss-skeleton h-9 w-9 shrink-0 rounded-full" />
						<div className="flex min-w-0 flex-col gap-1.5">
							<span className="ss-skeleton h-3.5 w-28 max-w-full rounded-full sm:w-36" />
							<span className="ss-skeleton h-2.5 w-20 max-w-full rounded-full sm:w-24" />
						</div>
					</div>
					<span className="ss-skeleton h-4 w-14 shrink-0 rounded-full" />
				</GlassCard>
			))}
		</div>
	);
}

type LoadingSkeletonProps = {
	rows?: number;
	label?: string;
	variant?: SkeletonVariant;
};

export function LoadingSkeleton({
	rows = 3,
	label = "Loading content",
	variant = "list",
}: LoadingSkeletonProps) {
	if (variant === "home") {
		return (
			<div
				role="status"
				aria-label={label}
				className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-1 gap-5"
			>
				<GlassCard className="w-full min-w-0 rounded-3xl p-4 sm:p-5">
					<span className="ss-skeleton block h-6 w-36 rounded-full" />
					<div className="my-3 flex w-full min-w-0 items-center gap-2">
						<span className="ss-skeleton h-12 min-w-0 flex-1 rounded-full sm:h-14" />
						<span className="ss-skeleton h-11 w-11 shrink-0 rounded-full sm:h-14 sm:w-14" />
						<span className="ss-skeleton h-11 w-11 shrink-0 rounded-full sm:h-14 sm:w-14" />
					</div>
					<span className="ss-skeleton block h-16 w-full rounded-3xl sm:h-20" />
					<span className="ss-skeleton mt-3 block h-3 w-3/4 rounded-full" />
				</GlassCard>
				<div className="w-full min-w-0">
					<div className="mb-3 flex items-center justify-between gap-2">
						<span className="ss-skeleton h-6 w-32 rounded-full" />
						<span className="ss-skeleton h-9 w-28 rounded-full" />
					</div>
					<SkeletonRowList rows={3} />
				</div>
			</div>
		);
	}

	if (variant === "activity") {
		return (
			<div role="status" aria-label={label} className="flex w-full min-w-0 flex-col gap-4">
				<div className="border-b border-[var(--border)] pb-4">
					<div className="flex items-center justify-between gap-3">
						<div className="flex flex-col gap-1.5">
							<span className="ss-skeleton h-5 w-24 rounded-full" />
							<span className="ss-skeleton h-3 w-36 rounded-full" />
						</div>
						<span className="ss-skeleton h-10 w-24 rounded-full" />
					</div>
					<div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
						<span className="ss-skeleton h-10 w-full flex-1 rounded-full" />
						<span className="ss-skeleton h-10 w-full rounded-full sm:w-40" />
					</div>
					<div className="mt-3 flex flex-wrap gap-1.5">
						{Array.from({ length: 5 }).map((_, i) => (
							<span key={i} className="ss-skeleton h-8 w-16 rounded-full" />
						))}
					</div>
				</div>
				<SkeletonRowList rows={4} />
			</div>
		);
	}

	if (variant === "budget") {
		return (
			<div role="status" aria-label={label} className="flex w-full min-w-0 flex-col gap-4">
				<div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
					<div className="flex flex-col gap-1.5">
						<span className="ss-skeleton h-5 w-24 rounded-full" />
						<span className="ss-skeleton h-3 w-32 rounded-full" />
					</div>
					<div className="flex gap-1.5">
						<span className="ss-skeleton h-10 w-10 rounded-full" />
						<span className="ss-skeleton h-10 w-10 rounded-full" />
					</div>
				</div>
				<GlassCard className="rounded-3xl p-5 sm:p-6">
					<div className="flex items-start justify-between gap-3">
						<div className="flex min-w-0 flex-1 flex-col gap-2">
							<span className="ss-skeleton h-3 w-28 rounded-full" />
							<span className="ss-skeleton h-8 w-36 rounded-full" />
							<span className="ss-skeleton h-3 w-48 max-w-full rounded-full" />
						</div>
						<span className="ss-skeleton h-10 w-24 shrink-0 rounded-full" />
					</div>
				</GlassCard>
				<div className="grid grid-cols-2 gap-3">
					<GlassCard className="rounded-2xl p-4">
						<span className="ss-skeleton block h-3 w-20 rounded-full" />
						<span className="ss-skeleton mt-3 block h-6 w-24 rounded-full" />
					</GlassCard>
					<GlassCard className="rounded-2xl p-4">
						<span className="ss-skeleton block h-3 w-20 rounded-full" />
						<span className="ss-skeleton mt-3 block h-6 w-24 rounded-full" />
					</GlassCard>
				</div>
				<GlassCard className="rounded-2xl p-4">
					<span className="ss-skeleton block h-3 w-32 rounded-full" />
					<span className="ss-skeleton mt-3 block h-2.5 w-full rounded-full" />
				</GlassCard>
				<SkeletonRowList rows={2} />
			</div>
		);
	}

	if (variant === "insights") {
		return (
			<div role="status" aria-label={label} className="flex w-full min-w-0 flex-col gap-4">
				<div className="border-b border-[var(--border)] pb-3">
					<span className="ss-skeleton block h-5 w-24 rounded-full" />
					<span className="ss-skeleton mt-1.5 block h-3 w-40 rounded-full" />
				</div>
				<div className="grid grid-cols-2 gap-3">
					<GlassCard className="rounded-2xl p-4">
						<span className="ss-skeleton block h-3 w-16 rounded-full" />
						<span className="ss-skeleton mt-3 block h-6 w-24 rounded-full" />
					</GlassCard>
					<GlassCard className="rounded-2xl p-4">
						<span className="ss-skeleton block h-3 w-20 rounded-full" />
						<span className="ss-skeleton mt-3 block h-6 w-24 rounded-full" />
					</GlassCard>
				</div>
				<GlassCard className="rounded-3xl p-5">
					<span className="ss-skeleton block h-4 w-36 rounded-full" />
					<div className="mt-4 flex flex-col gap-3">
						<span className="ss-skeleton h-3 w-full rounded-full" />
						<span className="ss-skeleton h-3 w-5/6 rounded-full" />
						<span className="ss-skeleton h-3 w-2/3 rounded-full" />
					</div>
				</GlassCard>
				<GlassCard className="rounded-2xl p-4">
					<span className="ss-skeleton block h-4 w-40 rounded-full" />
					<span className="ss-skeleton mt-3 block h-3 w-full rounded-full" />
					<span className="ss-skeleton mt-2 block h-3 w-4/5 rounded-full" />
				</GlassCard>
			</div>
		);
	}

	if (variant === "settings") {
		return (
			<div role="status" aria-label={label} className="flex w-full min-w-0 flex-col gap-4">
				<div className="border-b border-[var(--border)] pb-3">
					<span className="ss-skeleton block h-5 w-24 rounded-full" />
				</div>
				<GlassCard className="rounded-3xl p-4 sm:p-5">
					<span className="ss-skeleton block h-4 w-28 rounded-full" />
					<span className="ss-skeleton mt-2 block h-3 w-44 rounded-full" />
					<span className="ss-skeleton mt-4 block h-11 w-full rounded-2xl" />
					<span className="ss-skeleton mt-3 block h-10 w-32 rounded-full" />
				</GlassCard>
				<GlassCard className="rounded-3xl p-4 sm:p-5">
					<span className="ss-skeleton block h-4 w-28 rounded-full" />
					<span className="ss-skeleton mt-3 block h-11 w-full rounded-full" />
				</GlassCard>
			</div>
		);
	}

	return (
		<div role="status" aria-label={label} className="w-full min-w-0">
			<SkeletonRowList rows={rows} />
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
			className="ss-row-enter flex flex-col items-start gap-3 rounded-2xl border border-[var(--danger)]/45 bg-[var(--danger-soft)] p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between"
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
