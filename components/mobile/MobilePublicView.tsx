"use client";

import {
	faArrowRight,
	faBars,
	faChartSimple,
	faPenToSquare,
	faReceipt,
	faShieldHalved,
	faWallet,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { BudgetPreview } from "@/components/public/BudgetPreview";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GlassButton, GlassCard } from "@/components/liquid-glass";
import { IconButton } from "@/components/ui/Buttons";

export type MobilePublicRoute = "/" | "/about" | "/how-it-works" | "/auth";

export function MobilePublicHeader({ activeRoute }: { activeRoute: MobilePublicRoute }) {
	const [menuOpen, setMenuOpen] = useState(false);

	const header = useRef<HTMLElement>(null);
	useEffect(() => {
		if (!menuOpen) return;
		const dismiss = (event: PointerEvent) => {
			if (!header.current?.contains(event.target as Node)) setMenuOpen(false);
		};
		document.addEventListener("pointerdown", dismiss);
		return () => document.removeEventListener("pointerdown", dismiss);
	}, [menuOpen]);
	const drawerLinkClass = (isActive: boolean) =>
		`ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold ${
			isActive
				? "bg-[var(--surface-2)] text-[var(--text)]"
				: "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
		}`;

	return (
		<header
			ref={header}
			className="ss-divider-bottom ss-header ss-public-header sticky top-0 z-30"
			onKeyDown={(event) => {
				if (menuOpen && event.key === "Escape") {
					event.currentTarget.querySelector<HTMLButtonElement>("[aria-expanded]")?.focus();
					setMenuOpen(false);
				}
			}}
			onBlur={(event) => {
				if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
					setMenuOpen(false);
			}}
		>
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
							<Link href="/auth">Sign in</Link>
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
				<div className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto overscroll-contain px-3 pb-4 pt-2">
					<GlassCard tint={0.95} className="ss-dropdown-enter ml-auto max-w-sm rounded-3xl p-2">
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
								How it works
							</Link>
							<Link
								href="/auth"
								aria-current={activeRoute === "/auth" ? "page" : undefined}
								onClick={() => setMenuOpen(false)}
								className={drawerLinkClass(activeRoute === "/auth")}
							>
								Sign in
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

			<main className="ss-page-enter flex w-full min-w-0 flex-1 flex-col items-center px-4 pb-10">
				<div className="my-auto w-full min-w-0">{children}</div>
			</main>

			<footer className="border-t border-[var(--border)] bg-[var(--bg)]">
				<div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-[var(--text-muted)]">
					<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
					<div className="flex flex-wrap items-center gap-x-4 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
						<Link href="/expense-guide" className="ss-focus hover:text-[var(--text)]">
							Expense guide
						</Link>
						<Link href="/privacy" className="ss-focus hover:text-[var(--text)]">
							Privacy
						</Link>
						<Link href="/about" className="ss-focus hover:text-[var(--text)]">
							About
						</Link>
						<Link href="/how-it-works" className="ss-focus hover:text-[var(--text)]">
							How it works
						</Link>
						<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
							Sign in
						</Link>
					</div>
				</div>
			</footer>
		</div>
	);
}

export function MobilePublicView() {
	return (
		<MobilePublicFrame activeRoute="/">
			<section className="mx-auto max-w-md py-9 text-center">
				<h1 className="font-primary text-[clamp(2rem,9vw,3rem)] font-bold leading-[1.08] tracking-[-0.045em]">
					<span className="block">Know what</span>
					<span className="block">you can spend.</span>
				</h1>
				<p className="mx-auto mt-4 max-w-sm text-base leading-relaxed text-[var(--text-muted)]">
					Set aside rent and bills, then see what’s left for the month. Type or speak expenses in
					English or Hinglish.
				</p>
				<div className="mt-6 flex flex-wrap items-center justify-center gap-4">
					<GlassButton
						asChild
						material="tinted"
						size="lg"
						icon={<FontAwesomeIcon icon={faArrowRight} />}
						className="bg-[var(--accent)] !px-5 text-[var(--accent-fg)]"
					>
						<Link href="/auth">Get started</Link>
					</GlassButton>
					<Link
						href="/how-it-works"
						className="ss-focus inline-flex min-h-11 items-center rounded-full text-sm font-semibold"
					>
						How it works
					</Link>
				</div>
			</section>
			<BudgetPreview />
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
				<p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
					SmartSpend helps students separate fixed monthly bills from everyday money so you always
					know what stays safe to spend.
				</p>

				<div className="mt-5 flex flex-col gap-3">
					{MOBILE_ABOUT_PILLARS.map((item) => (
						<GlassCard key={item.title} className="rounded-2xl p-4">
							<div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
								<FontAwesomeIcon icon={item.icon} />
								<h2 className="font-primary text-sm">{item.title}</h2>
							</div>
							<p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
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
				<p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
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
							<p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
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
