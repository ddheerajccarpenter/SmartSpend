"use client";

import {
	faArrowRight,
	faMicrophone,
	faPenToSquare,
	faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";

export type DesktopPublicSection = "home" | "about" | "how";

type DesktopPublicHeaderProps = {
	activeRoute: "/" | "/auth";
	activeSection?: DesktopPublicSection;
	onSelectSection?: (section: DesktopPublicSection) => void;
};

export function DesktopPublicHeader({
	activeRoute,
	activeSection = "home",
	onSelectSection,
}: DesktopPublicHeaderProps) {
	const navLinkClass = (isActive: boolean) =>
		`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold transition-colors ${
			isActive
				? "bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]"
				: "border border-transparent text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
		}`;

	return (
		<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
			<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-8">
				<Link
					href="/"
					onClick={() => onSelectSection?.("home")}
					className="ss-focus shrink-0 rounded-full"
				>
					<BrandMark />
				</Link>

				<div className="flex items-center gap-3">
					<nav aria-label="Desktop public navigation" className="flex items-center gap-1.5">
						<Link
							href="/"
							aria-current={activeRoute === "/" && activeSection === "home" ? "page" : undefined}
							onClick={() => onSelectSection?.("home")}
							className={navLinkClass(activeRoute === "/" && activeSection === "home")}
						>
							Home
						</Link>
						<Link
							href="/#desktop-about"
							aria-current={activeRoute === "/" && activeSection === "about" ? "true" : undefined}
							onClick={() => onSelectSection?.("about")}
							className={navLinkClass(activeRoute === "/" && activeSection === "about")}
						>
							About
						</Link>
						<Link
							href="/#desktop-how"
							aria-current={activeRoute === "/" && activeSection === "how" ? "true" : undefined}
							onClick={() => onSelectSection?.("how")}
							className={navLinkClass(activeRoute === "/" && activeSection === "how")}
						>
							How It Works
						</Link>
					</nav>

					<span aria-hidden="true" className="h-5 w-px bg-[var(--border)]" />

					<Link
						href="/auth"
						aria-current={activeRoute === "/auth" ? "page" : undefined}
						className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full border px-4 text-xs font-semibold ${
							activeRoute === "/auth"
								? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
								: "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] hover:opacity-90"
						}`}
					>
						Sign In / Up
					</Link>

					<ThemeToggle variant="compact" />
				</div>
			</div>
		</header>
	);
}

const HOW_IT_WORKS_STEPS = [
	{
		step: "1. Set your budget",
		description: "Set your monthly spending limit and reserve recurring bills first.",
	},
	{
		step: "2. Record expenses",
		description: "Type everyday purchases quickly so your balance stays accurate.",
	},
	{
		step: "3. Understand spending",
		description: "See your safe-to-spend balance and category totals at a glance.",
	},
] as const;

export function DesktopPublicView() {
	const [activeSection, setActiveSection] = useState<DesktopPublicSection>("home");

	useEffect(() => {
		const syncFromHash = () => {
			if (window.location.hash === "#desktop-about") {
				setActiveSection("about");
			} else if (window.location.hash === "#desktop-how") {
				setActiveSection("how");
			} else {
				setActiveSection("home");
			}
		};

		syncFromHash();
		window.addEventListener("hashchange", syncFromHash);

		if (typeof IntersectionObserver === "undefined") {
			return () => window.removeEventListener("hashchange", syncFromHash);
		}

		const targets: Array<{ id: string; section: DesktopPublicSection }> = [
			{ id: "desktop-hero", section: "home" },
			{ id: "desktop-about", section: "about" },
			{ id: "desktop-how", section: "how" },
		];

		const visibility = new Map<DesktopPublicSection, number>();
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					const mapped = targets.find((item) => item.id === entry.target.id);
					if (mapped) {
						visibility.set(mapped.section, entry.isIntersecting ? entry.intersectionRatio : 0);
					}
				}
				let best: DesktopPublicSection = "home";
				let bestScore = 0;
				for (const { section } of targets) {
					const score = visibility.get(section) ?? 0;
					if (score > bestScore) {
						bestScore = score;
						best = section;
					}
				}
				if (bestScore > 0) {
					setActiveSection(best);
				}
			},
			{ rootMargin: "-20% 0px -45% 0px", threshold: [0.1, 0.35, 0.65] },
		);

		for (const { id } of targets) {
			const element = document.getElementById(id);
			if (element) observer.observe(element);
		}

		return () => {
			window.removeEventListener("hashchange", syncFromHash);
			observer.disconnect();
		};
	}, []);

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<DesktopPublicHeader
				activeRoute="/"
				activeSection={activeSection}
				onSelectSection={setActiveSection}
			/>

			<main className="mx-auto max-w-6xl px-8">
				<section
					id="desktop-hero"
					className="grid scroll-mt-24 grid-cols-12 items-center gap-10 py-14 lg:py-16"
				>
					<div className="col-span-6">
						<h1 className="font-display text-4xl font-bold leading-[1.08] text-[var(--text)] lg:text-5xl">
							<span className="block">Know what</span>
							<span className="block">you can spend.</span>
						</h1>
						<p className="mt-4 max-w-md text-base leading-relaxed text-[var(--text-muted)]">
							Track expenses. Plan your budget. Spend with clarity.
						</p>
						<div className="mt-7 flex items-center gap-3">
							<Link
								href="/auth"
								className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--accent)] bg-[var(--accent)] px-6 text-sm font-semibold text-[var(--accent-fg)]"
							>
								<span>Get started</span>
								<FontAwesomeIcon icon={faArrowRight} className="text-xs" />
							</Link>
							<a
								href="#desktop-how"
								onClick={() => setActiveSection("how")}
								className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
							>
								How it works
							</a>
						</div>
					</div>

					<div className="col-span-6">
						<div
							aria-label="Desktop workspace preview"
							className="ss-surface rounded-3xl p-6 shadow-xs"
						>
							<div className="flex items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
								<BrandMark compact />
								<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
									Interface preview
								</span>
							</div>

							<div className="mt-5 flex flex-col gap-3.5">
								<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
									<div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
										<FontAwesomeIcon icon={faPenToSquare} className="text-[var(--text-muted)]" />
										<span className="font-primary uppercase tracking-wide">Expense entry</span>
									</div>
									<p className="mt-1.5 text-xs text-[var(--text-muted)]">
										Text to add expense in English or Hinglish
									</p>
								</div>

								<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
									<div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
										<FontAwesomeIcon icon={faMicrophone} className="text-[var(--text-muted)]" />
										<span className="font-primary uppercase tracking-wide">Voice entry</span>
									</div>
									<p className="mt-1.5 text-xs text-[var(--text-muted)]">
										Say in local language to capture expenses faster
									</p>
								</div>

								<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
									<div className="flex items-center justify-between gap-3">
										<div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
											<FontAwesomeIcon icon={faWallet} className="text-[var(--text-muted)]" />
											<span className="font-primary uppercase tracking-wide">Safe to spend</span>
										</div>
										<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-0.5 text-[11px] font-medium text-[var(--text)]">
											Set your budget
										</span>
									</div>
									<p className="mt-1.5 text-xs text-[var(--text-muted)]">
										Your remaining allowance updates after monthly commitments are reserved.
									</p>
								</div>
							</div>
						</div>
					</div>
				</section>

				<section id="desktop-about" className="scroll-mt-24 py-10">
					<div className="ss-surface-secondary rounded-3xl p-8">
						<h2 className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
							About SmartSpend
						</h2>
						<p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text)]">
							SmartSpend helps students separate fixed monthly bills from everyday spending money.
							Track expenses as they happen and keep your monthly budget clear without spreadsheets
							or clutter.
						</p>
					</div>
				</section>

				<section id="desktop-how" className="scroll-mt-24 py-10 pb-14">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						How it works
					</h2>
					<div className="mt-5 grid grid-cols-3 gap-5">
						{HOW_IT_WORKS_STEPS.map((item) => (
							<div key={item.step} className="ss-surface rounded-2xl p-6">
								<p className="font-display text-lg font-bold text-[var(--text)]">{item.step}</p>
								<p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
									{item.description}
								</p>
							</div>
						))}
					</div>
				</section>
			</main>

			<footer className="border-t border-[var(--border)]">
				<div className="mx-auto flex max-w-6xl items-center justify-between px-8 py-6 text-xs text-[var(--text-muted)]">
					<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
					<div className="flex items-center gap-6">
						<Link
							href="/#desktop-about"
							onClick={() => setActiveSection("about")}
							className="ss-focus hover:text-[var(--text)]"
						>
							About
						</Link>
						<Link
							href="/#desktop-how"
							onClick={() => setActiveSection("how")}
							className="ss-focus hover:text-[var(--text)]"
						>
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
