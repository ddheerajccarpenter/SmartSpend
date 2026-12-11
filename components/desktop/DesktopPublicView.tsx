"use client";

import {
	faArrowRight,
	faChartSimple,
	faMicrophone,
	faPenToSquare,
	faReceipt,
	faShieldHalved,
	faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlassBadge, GlassButton, GlassCard, GlassLayer } from "@/components/liquid-glass";

export type DesktopPublicRoute = "/" | "/about" | "/how-it-works" | "/auth";

type DesktopPublicHeaderProps = {
	activeRoute: DesktopPublicRoute;
};

export function DesktopPublicHeader({ activeRoute }: DesktopPublicHeaderProps) {
	const navItems: Array<{ href: "/" | "/about" | "/how-it-works"; label: string }> = [
		{ href: "/", label: "Home" },
		{ href: "/about", label: "About" },
		{ href: "/how-it-works", label: "How It Works" },
	];

	return (
		<header
			data-glass-host=""
			className="sticky top-0 z-30 border-b border-black/8 bg-white/75 backdrop-blur-md dark:border-white/12 dark:bg-neutral-900/70"
		>
			<GlassLayer material="clear" tint={0.76} blur={8} live swell={false} />
			<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-8">
				<Link href="/" className="ss-focus shrink-0 rounded-full">
					<BrandMark />
				</Link>

				<div className="flex items-center gap-3">
					<nav aria-label="Desktop public navigation" className="flex items-center gap-1.5">
						{navItems.map((item) => {
							const isActive = activeRoute === item.href;
							return (
								<GlassButton
									key={item.href}
									asChild
									material="clear"
									tint={isActive ? 0.78 : 0.45}
									size="sm"
									tempo="quick"
									className={`font-primary !h-9 !px-4 text-xs ${
										isActive ? "font-semibold" : "opacity-80 hover:opacity-100"
									}`}
								>
									<Link href={item.href} aria-current={isActive ? "page" : undefined}>
										{item.label}
									</Link>
								</GlassButton>
							);
						})}
					</nav>

					<span aria-hidden="true" className="h-5 w-px bg-[var(--border)]" />

					<GlassButton
						asChild
						material="tinted"
						size="sm"
						tempo="quick"
						className="font-primary !h-9 bg-[var(--accent)] px-4 text-xs text-[var(--accent-fg)]"
					>
						<Link href="/auth" aria-current={activeRoute === "/auth" ? "page" : undefined}>
							Sign In / Up
						</Link>
					</GlassButton>

					<ThemeToggle variant="compact" />
				</div>
			</div>
		</header>
	);
}

function DesktopPublicFrame({
	activeRoute,
	children,
}: {
	activeRoute: DesktopPublicRoute;
	children: ReactNode;
}) {
	return (
		<div className="flex min-h-dvh flex-col text-[var(--text)]">
			<DesktopPublicHeader activeRoute={activeRoute} />

			<main className="ss-page-enter mx-auto w-full max-w-6xl flex-1 px-8">{children}</main>

			<footer className="border-t border-[var(--border)] bg-white/40 backdrop-blur-sm dark:bg-neutral-950/40">
				<div className="mx-auto flex max-w-6xl items-center justify-between px-8 py-6 text-xs text-[var(--text-muted)]">
					<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
					<div className="flex items-center gap-6">
						<Link href="/" className="ss-focus hover:text-[var(--text)]">
							Home
						</Link>
						<Link href="/expense-guide">Expense guide</Link>
						<Link href="/privacy">Privacy</Link>
						<Link href="/about" className="ss-focus hover:text-[var(--text)]">
							About
						</Link>
						<Link href="/how-it-works" className="ss-focus hover:text-[var(--text)]">
							How It Works
						</Link>
						<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
							Sign In / Up
						</Link>
					</div>
				</div>
			</footer>
		</div>
	);
}

export function DesktopPublicView() {
	return (
		<DesktopPublicFrame activeRoute="/">
			<section className="grid grid-cols-12 items-center gap-10 py-16 lg:py-20">
				<div className="col-span-6">
					<h1 className="font-display text-4xl font-bold leading-[1.08] text-[var(--text)] lg:text-5xl">
						<span className="block">Know what</span>
						<span className="block">you can spend.</span>
					</h1>
					<p className="mt-4 max-w-md text-base leading-relaxed text-[var(--text-muted)]">
						Track expenses. Plan your budget. Spend with clarity.
					</p>
					<div className="mt-7 flex items-center gap-3">
						<GlassButton
							asChild
							material="tinted"
							size="lg"
							tempo="quick"
							icon={<FontAwesomeIcon icon={faArrowRight} className="text-xs" />}
							className="font-primary bg-[var(--accent)] px-6 text-sm text-[var(--accent-fg)]"
						>
							<Link href="/auth">Get started</Link>
						</GlassButton>
						<GlassButton
							asChild
							material="clear"
							tint={0.68}
							size="lg"
							tempo="quick"
							className="font-primary px-5 text-sm"
						>
							<Link href="/how-it-works">How it works</Link>
						</GlassButton>
					</div>
				</div>

				<div className="col-span-6">
					<div className="relative">
						<GlassCard aria-label="Desktop workspace preview" className="rounded-[30px] p-6">
							<div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
								<BrandMark compact />
								<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
									Interface preview
								</span>
							</div>

							<div className="mt-5 flex flex-col gap-3.5">
								<GlassCard tint={0.68} blur={3} className="rounded-2xl p-4">
									<div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
										<FontAwesomeIcon icon={faPenToSquare} className="text-[var(--text-muted)]" />
										<span className="font-primary uppercase tracking-wide">Expense entry</span>
									</div>
									<p className="mt-1.5 text-xs text-[var(--text-muted)]">
										Text to add expense in English or Hinglish
									</p>
								</GlassCard>

								<GlassCard tint={0.68} blur={3} className="rounded-2xl p-4">
									<div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
										<FontAwesomeIcon icon={faMicrophone} className="text-[var(--text-muted)]" />
										<span className="font-primary uppercase tracking-wide">Voice entry</span>
									</div>
									<p className="mt-1.5 text-xs text-[var(--text-muted)]">
										Say in local language to capture expenses faster
									</p>
								</GlassCard>

								<GlassCard tint={0.68} blur={3} className="rounded-2xl p-4">
									<div className="flex items-center justify-between gap-3">
										<div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
											<FontAwesomeIcon icon={faWallet} className="text-[var(--text-muted)]" />
											<span className="font-primary uppercase tracking-wide">Safe to spend</span>
										</div>
										<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-0.5 text-[11px] font-medium text-[var(--text)]">
											Set your budget
										</span>
									</div>
									<p className="mt-1.5 text-xs text-[var(--text-muted)]">
										Your remaining allowance updates after monthly commitments are reserved.
									</p>
								</GlassCard>
							</div>
						</GlassCard>
						<GlassBadge className="absolute -right-3 -top-3 bg-[#0a6cff] text-white">
							Gemini AI
						</GlassBadge>
					</div>
				</div>
			</section>
		</DesktopPublicFrame>
	);
}

const ABOUT_PILLARS = [
	{
		icon: faWallet,
		title: "Built for student budgets",
		description:
			"Separate fixed commitments like rent, hostel fees, and subscriptions from money meant for day-to-day spending.",
	},
	{
		icon: faReceipt,
		title: "Fast everyday logging",
		description:
			"Capture daily purchases in seconds with plain expense notes, categories, and clear monthly history.",
	},
	{
		icon: faShieldHalved,
		title: "Private by account",
		description:
			"Your budgets, commitments, and recorded expenses stay private to your own account with zero ad clutter.",
	},
] as const;

export function DesktopAboutView() {
	return (
		<DesktopPublicFrame activeRoute="/about">
			<section className="py-14 lg:py-16">
				<div className="max-w-2xl">
					<p className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						About SmartSpend
					</p>
					<h1 className="font-display mt-3 text-4xl font-bold leading-[1.1] text-[var(--text)]">
						Clear daily spending without spreadsheet clutter.
					</h1>
					<p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
						SmartSpend helps students track everyday purchases, reserve monthly bills before
						spending, and see an honest safe-to-spend number throughout the month.
					</p>
				</div>

				<div className="mt-10 grid grid-cols-3 gap-5">
					{ABOUT_PILLARS.map((item) => (
						<GlassCard key={item.title} className="rounded-3xl p-6">
							<FontAwesomeIcon icon={item.icon} className="text-sm text-[var(--text)]" />
							<h2 className="font-primary mt-4 text-sm font-semibold text-[var(--text)]">
								{item.title}
							</h2>
							<p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
								{item.description}
							</p>
						</GlassCard>
					))}
				</div>

				<div className="mt-10 flex items-center gap-3">
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						tempo="quick"
						icon={<FontAwesomeIcon icon={faArrowRight} className="text-xs" />}
						className="font-primary bg-[var(--accent)] px-6 text-sm text-[var(--accent-fg)]"
					>
						<Link href="/auth">Get started</Link>
					</GlassButton>
					<GlassButton
						asChild
						material="clear"
						tint={0.68}
						size="lg"
						tempo="quick"
						className="font-primary px-5 text-sm"
					>
						<Link href="/how-it-works">See how it works</Link>
					</GlassButton>
				</div>
			</section>
		</DesktopPublicFrame>
	);
}

const HOW_IT_WORKS_STEPS = [
	{
		icon: faWallet,
		step: "1. Set your budget",
		description: "Set your monthly spending limit and reserve recurring bills and rent first.",
		detail: "SmartSpend calculates what remains after fixed monthly commitments are accounted for.",
	},
	{
		icon: faPenToSquare,
		step: "2. Record expenses",
		description: "Type everyday purchases quickly so your balance stays accurate.",
		detail: "Organize each expense by category and edit or remove records anytime.",
	},
	{
		icon: faChartSimple,
		step: "3. Understand spending",
		description: "See your safe-to-spend balance and category totals at a glance.",
		detail: "Review weekly and monthly totals to adjust your pace before running low.",
	},
] as const;

export function DesktopHowItWorksView() {
	return (
		<DesktopPublicFrame activeRoute="/how-it-works">
			<section className="py-14 lg:py-16">
				<div className="max-w-2xl">
					<p className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						How it works
					</p>
					<h1 className="font-display mt-3 text-4xl font-bold leading-[1.1] text-[var(--text)]">
						Three simple steps from budget to clarity.
					</h1>
					<p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
						Start with your monthly limit, capture daily expenses in seconds, and keep track of what
						stays safe to spend.
					</p>
				</div>

				<div className="mt-10 grid grid-cols-3 gap-5">
					{HOW_IT_WORKS_STEPS.map((item) => (
						<GlassCard key={item.step} className="flex flex-col justify-between rounded-3xl p-6">
							<div>
								<FontAwesomeIcon icon={item.icon} className="text-sm text-[var(--text)]" />
								<h2 className="font-display mt-4 text-xl font-bold text-[var(--text)]">
									{item.step}
								</h2>
								<p className="mt-2 text-xs leading-relaxed text-[var(--text)]">
									{item.description}
								</p>
							</div>
							<p className="mt-4 border-t border-[var(--border)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
								{item.detail}
							</p>
						</GlassCard>
					))}
				</div>

				<div className="mt-10 flex items-center gap-3">
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						tempo="quick"
						icon={<FontAwesomeIcon icon={faArrowRight} className="text-xs" />}
						className="font-primary bg-[var(--accent)] px-6 text-sm text-[var(--accent-fg)]"
					>
						<Link href="/auth">Get started</Link>
					</GlassButton>
					<GlassButton
						asChild
						material="clear"
						tint={0.68}
						size="lg"
						tempo="quick"
						className="font-primary px-5 text-sm"
					>
						<Link href="/about">About SmartSpend</Link>
					</GlassButton>
				</div>
			</section>
		</DesktopPublicFrame>
	);
}
