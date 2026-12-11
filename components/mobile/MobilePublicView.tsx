"use client";

import {
	faArrowRight,
	faBars,
	faChartSimple,
	faMicrophone,
	faPenToSquare,
	faReceipt,
	faShieldHalved,
	faWallet,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import {
	GlassBadge,
	GlassButton,
	GlassCard,
	GlassLayer,
	GlassTabs,
} from "@/components/liquid-glass";
import { IconButton } from "@/components/ui/Buttons";

export type MobilePublicRoute = "/" | "/about" | "/how-it-works" | "/auth";

export function MobilePublicHeader({ activeRoute }: { activeRoute: MobilePublicRoute }) {
	const [menuOpen, setMenuOpen] = useState(false);

	const drawerLinkClass = (isActive: boolean) =>
		`ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold ${
			isActive
				? "bg-[var(--surface-2)] text-[var(--text)]"
				: "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
		}`;

	return (
		<header
			data-glass-host=""
			className="sticky top-0 z-30 border-b border-black/8 bg-white/75 backdrop-blur-md dark:border-white/12 dark:bg-neutral-900/70"
		>
			<GlassLayer material="clear" tint={0.76} blur={8} live swell={false} />
			<div className="flex h-14 items-center justify-between gap-2 px-4">
				<Link href="/" aria-label="SmartSpend Home" className="ss-focus shrink-0 rounded-full">
					<BrandMark compact showWordmark={false} />
				</Link>

				<div className="flex items-center gap-1.5">
					<ThemeToggle variant="compact" />
					{activeRoute !== "/auth" ? (
						<GlassButton
							asChild
							material="tinted"
							size="sm"
							tempo="quick"
							className="font-primary !h-10 bg-[var(--accent)] px-3.5 text-xs text-[var(--accent-fg)]"
						>
							<Link href="/auth">Sign In</Link>
						</GlassButton>
					) : null}
					<IconButton
						icon={menuOpen ? faXmark : faBars}
						label={menuOpen ? "Close menu" : "More pages"}
						aria-expanded={menuOpen}
						size="sm"
						onClick={() => setMenuOpen((prev) => !prev)}
					/>
				</div>
			</div>

			{menuOpen ? (
				<div className="px-4 pb-3 pt-1">
					<GlassCard tint={0.86} blur={8} className="ss-dropdown-enter rounded-3xl p-2">
						<nav aria-label="Phone navigation menu" className="flex flex-col gap-1">
							<Link
								href="/"
								aria-current={activeRoute === "/" ? "page" : undefined}
								onClick={() => setMenuOpen(false)}
								className={drawerLinkClass(activeRoute === "/")}
							>
								Home
							</Link>
							<Link
								href="/about"
								aria-current={activeRoute === "/about" ? "page" : undefined}
								onClick={() => setMenuOpen(false)}
								className={drawerLinkClass(activeRoute === "/about")}
							>
								About
							</Link>
							<Link
								href="/how-it-works"
								aria-current={activeRoute === "/how-it-works" ? "page" : undefined}
								onClick={() => setMenuOpen(false)}
								className={drawerLinkClass(activeRoute === "/how-it-works")}
							>
								How It Works
							</Link>
							<Link
								href="/auth"
								aria-current={activeRoute === "/auth" ? "page" : undefined}
								onClick={() => setMenuOpen(false)}
								className={drawerLinkClass(activeRoute === "/auth")}
							>
								Sign In / Up
							</Link>
						</nav>
					</GlassCard>
				</div>
			) : null}
		</header>
	);
}

function MobilePublicFrame({
	activeRoute,
	children,
}: {
	activeRoute: MobilePublicRoute;
	children: ReactNode;
}) {
	return (
		<div className="flex min-h-dvh flex-col text-[var(--text)]">
			<MobilePublicHeader activeRoute={activeRoute} />

			<main className="ss-page-enter w-full min-w-0 flex-1 px-4 pb-10">{children}</main>

			<footer className="border-t border-[var(--border)] bg-white/40 backdrop-blur-sm dark:bg-neutral-950/40">
				<div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-[var(--text-muted)]">
					<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
					<div className="flex flex-wrap items-center gap-3">
						<Link href="/expense-guide">Expense guide</Link>
						<Link href="/privacy">Privacy</Link>
						<Link href="/about" className="ss-focus hover:text-[var(--text)]">
							About
						</Link>
						<Link href="/how-it-works" className="ss-focus hover:text-[var(--text)]">
							How It Works
						</Link>
						<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
							Sign In
						</Link>
					</div>
				</div>
			</footer>
		</div>
	);
}

export function MobilePublicView() {
	const [infoTab, setInfoTab] = useState<"why" | "how">("why");

	return (
		<MobilePublicFrame activeRoute="/">
			<section className="pt-8 pb-6 text-center">
				<h1 className="font-display text-3xl font-bold leading-tight text-[var(--text)]">
					<span className="block">Know what</span>
					<span className="block">you can spend.</span>
				</h1>
				<p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
					Track daily expenses in seconds. Keep your monthly budget clear.
				</p>

				<div className="mt-5 flex justify-center">
					<GlassTabs
						aria-label="Why or how SmartSpend works"
						value={infoTab}
						onValueChange={setInfoTab}
						size="lg"
						highlightClassName="bg-white shadow-sm dark:bg-neutral-700"
						options={[
							{ value: "why", label: "Why..." },
							{ value: "how", label: "How..." },
						]}
					/>
				</div>

				<GlassCard
					key={infoTab}
					className="ss-row-enter mx-auto mt-4 max-w-sm rounded-3xl p-4 text-left"
				>
					{infoTab === "why" ? (
						<>
							<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
								Student clarity first
							</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Separate rent and fixed bills from what is safe to spend today, without messy
								spreadsheets.
							</p>
							<Link
								href="/about"
								className="ss-focus font-primary mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)]"
							>
								<span>Read more</span>
								<FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
							</Link>
						</>
					) : (
						<>
							<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
								Simple monthly tracking
							</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Set a budget, record expenses quickly, and review your monthly spending pace.
							</p>
							<Link
								href="/how-it-works"
								className="ss-focus font-primary mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text)]"
							>
								<span>See all steps</span>
								<FontAwesomeIcon icon={faArrowRight} className="text-[10px]" />
							</Link>
						</>
					)}
				</GlassCard>
			</section>

			<section className="py-4">
				<div className="relative mx-auto max-w-xs">
					<GlassCard aria-label="Phone app structure preview" className="rounded-[28px] p-4">
						<div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
							<BrandMark compact showWordmark={false} />
							<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)]/80 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
								Preview
							</span>
						</div>

						<div className="mt-3.5 flex flex-col gap-2.5">
							<GlassCard tint={0.68} blur={3} className="rounded-2xl p-3">
								<div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--text)]">
									<FontAwesomeIcon icon={faPenToSquare} className="text-[var(--text-muted)]" />
									<span className="font-primary uppercase">Expense entry</span>
								</div>
								<p className="mt-1 text-[11px] text-[var(--text-muted)]">
									Text to add daily expenses
								</p>
							</GlassCard>

							<GlassCard tint={0.68} blur={3} className="rounded-2xl p-3">
								<div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--text)]">
									<FontAwesomeIcon icon={faMicrophone} className="text-[var(--text-muted)]" />
									<span className="font-primary uppercase">Voice entry</span>
								</div>
								<p className="mt-1 text-[11px] text-[var(--text-muted)]">
									Speak in English or Hinglish
								</p>
							</GlassCard>

							<GlassCard tint={0.68} blur={3} className="rounded-2xl p-3">
								<div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--text)]">
									<span className="inline-flex items-center gap-1.5">
										<FontAwesomeIcon icon={faWallet} className="text-[var(--text-muted)]" />
										<span className="font-primary uppercase">Safe to spend</span>
									</span>
									<span className="text-[10px] font-medium text-[var(--text-muted)]">
										Set your budget
									</span>
								</div>
							</GlassCard>
						</div>
					</GlassCard>
					<GlassBadge className="absolute -right-2 -top-2.5 bg-[#0a6cff] text-white">
						Voice AI
					</GlassBadge>
				</div>

				<div className="mt-6 flex justify-center">
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						tempo="quick"
						icon={<FontAwesomeIcon icon={faArrowRight} className="text-xs" />}
						iconPosition="end"
						className="font-primary bg-[var(--accent)] px-6 text-xs text-[var(--accent-fg)]"
					>
						<Link href="/auth">Get started</Link>
					</GlassButton>
				</div>
			</section>
		</MobilePublicFrame>
	);
}

const MOBILE_ABOUT_PILLARS = [
	{
		icon: faWallet,
		title: "Built for student budgets",
		description: "Separate fixed commitments like rent and fees from your everyday spending limit.",
	},
	{
		icon: faReceipt,
		title: "Fast everyday logging",
		description: "Record purchases in seconds with simple categories and monthly totals.",
	},
	{
		icon: faShieldHalved,
		title: "Private by account",
		description: "Budgets and expenses stay linked only to your personal SmartSpend account.",
	},
] as const;

export function MobileAboutView() {
	return (
		<MobilePublicFrame activeRoute="/about">
			<section className="mx-auto max-w-sm pt-7">
				<p className="font-primary text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
					About SmartSpend
				</p>
				<h1 className="font-display mt-2 text-2xl font-bold leading-tight text-[var(--text)]">
					Clear daily spending without spreadsheet clutter.
				</h1>
				<p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
					SmartSpend helps students separate fixed monthly bills from everyday money so you always
					know what stays safe to spend.
				</p>

				<div className="mt-5 flex flex-col gap-3">
					{MOBILE_ABOUT_PILLARS.map((item) => (
						<GlassCard key={item.title} className="rounded-2xl p-4">
							<div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
								<FontAwesomeIcon icon={item.icon} />
								<h2 className="font-primary uppercase">{item.title}</h2>
							</div>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								{item.description}
							</p>
						</GlassCard>
					))}
				</div>

				<div className="mt-6 flex flex-col gap-2.5">
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						tempo="quick"
						icon={<FontAwesomeIcon icon={faArrowRight} className="text-xs" />}
						className="font-primary w-full bg-[var(--accent)] text-xs text-[var(--accent-fg)]"
					>
						<Link href="/auth">Get started</Link>
					</GlassButton>
					<GlassButton
						asChild
						material="clear"
						tint={0.68}
						size="lg"
						tempo="quick"
						className="font-primary w-full text-xs"
					>
						<Link href="/how-it-works">See how it works</Link>
					</GlassButton>
				</div>
			</section>
		</MobilePublicFrame>
	);
}

const MOBILE_STEPS = [
	{
		icon: faWallet,
		step: "1. Set your budget",
		description: "Set a monthly cap and reserve fixed bills first.",
	},
	{
		icon: faPenToSquare,
		step: "2. Record expenses",
		description: "Log daily spending quickly in plain text.",
	},
	{
		icon: faChartSimple,
		step: "3. Understand spending",
		description: "Know what stays safe to spend all month.",
	},
] as const;

export function MobileHowItWorksView() {
	return (
		<MobilePublicFrame activeRoute="/how-it-works">
			<section className="mx-auto max-w-sm pt-7">
				<p className="font-primary text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
					How it works
				</p>
				<h1 className="font-display mt-2 text-2xl font-bold leading-tight text-[var(--text)]">
					Three steps from budget to clarity.
				</h1>
				<p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
					Start with your monthly budget, record expenses as you go, and watch your spending pace.
				</p>

				<div className="mt-5 flex flex-col gap-3">
					{MOBILE_STEPS.map((item) => (
						<GlassCard key={item.step} className="rounded-2xl p-4">
							<div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
								<FontAwesomeIcon icon={item.icon} />
								<span className="font-display text-base font-bold text-[var(--text)]">
									{item.step}
								</span>
							</div>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								{item.description}
							</p>
						</GlassCard>
					))}
				</div>

				<div className="mt-6 flex flex-col gap-2.5">
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						tempo="quick"
						icon={<FontAwesomeIcon icon={faArrowRight} className="text-xs" />}
						className="font-primary w-full bg-[var(--accent)] text-xs text-[var(--accent-fg)]"
					>
						<Link href="/auth">Get started</Link>
					</GlassButton>
					<GlassButton
						asChild
						material="clear"
						tint={0.68}
						size="lg"
						tempo="quick"
						className="font-primary w-full text-xs"
					>
						<Link href="/about">About SmartSpend</Link>
					</GlassButton>
				</div>
			</section>
		</MobilePublicFrame>
	);
}
