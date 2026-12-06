"use client";

import {
	faArrowRight,
	faBars,
	faMicrophone,
	faPenToSquare,
	faWallet,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { IconButton } from "@/components/ui/Buttons";

type MobilePublicSection = "home" | "about" | "how";

const MOBILE_STEPS = [
	{
		step: "1. Set your budget",
		description: "Set a monthly cap and reserve fixed bills first.",
	},
	{
		step: "2. Record expenses",
		description: "Log daily spending quickly in plain text.",
	},
	{
		step: "3. Understand spending",
		description: "Know what stays safe to spend all month.",
	},
] as const;

export function MobilePublicView() {
	const [menuOpen, setMenuOpen] = useState(false);
	const [infoTab, setInfoTab] = useState<"why" | "how">("why");
	const [activeSection, setActiveSection] = useState<MobilePublicSection>("home");

	useEffect(() => {
		if (typeof IntersectionObserver === "undefined") return;

		const targets: Array<{ id: string; section: MobilePublicSection }> = [
			{ id: "phone-hero", section: "home" },
			{ id: "phone-info", section: "about" },
			{ id: "phone-how", section: "how" },
		];

		const visibility = new Map<MobilePublicSection, number>();
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					const mapped = targets.find((item) => item.id === entry.target.id);
					if (mapped) {
						visibility.set(mapped.section, entry.isIntersecting ? entry.intersectionRatio : 0);
					}
				}
				let best: MobilePublicSection = "home";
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
			{ rootMargin: "-20% 0px -45% 0px", threshold: [0.1, 0.4, 0.7] },
		);

		for (const { id } of targets) {
			const element = document.getElementById(id);
			if (element) observer.observe(element);
		}

		return () => observer.disconnect();
	}, []);

	const drawerLinkClass = (isActive: boolean) =>
		`ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold ${
			isActive
				? "bg-[var(--surface-2)] text-[var(--text)]"
				: "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
		}`;

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			{/* Phone Header (Sketch 3: circular logo left, Sign In + Hamburger right) */}
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
				<div className="flex h-14 items-center justify-between gap-2 px-4">
					<Link
						href="/"
						aria-label="SmartSpend Home"
						onClick={() => setActiveSection("home")}
						className="ss-focus shrink-0 rounded-full"
					>
						<BrandMark compact showWordmark={false} />
					</Link>

					<div className="flex items-center gap-1.5">
						<ThemeToggle variant="compact" />
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)]"
						>
							Sign In
						</Link>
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
					<nav
						aria-label="Phone navigation menu"
						className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3"
					>
						<div className="flex flex-col gap-1">
							<a
								href="#phone-hero"
								onClick={() => {
									setActiveSection("home");
									setMenuOpen(false);
								}}
								className={drawerLinkClass(activeSection === "home")}
							>
								Home
							</a>
							<a
								href="#phone-info"
								onClick={() => {
									setInfoTab("why");
									setActiveSection("about");
									setMenuOpen(false);
								}}
								className={drawerLinkClass(activeSection === "about")}
							>
								About
							</a>
							<a
								href="#phone-how"
								onClick={() => {
									setInfoTab("how");
									setActiveSection("how");
									setMenuOpen(false);
								}}
								className={drawerLinkClass(activeSection === "how")}
							>
								How It Works
							</a>
							<Link
								href="/auth"
								onClick={() => setMenuOpen(false)}
								className={drawerLinkClass(false)}
							>
								Sign In / Up
							</Link>
						</div>
					</nav>
				) : null}
			</header>

			<main className="px-4 pb-10">
				<section id="phone-hero" className="scroll-mt-20 pt-8 pb-6 text-center">
					<h1 className="font-display text-3xl font-bold leading-tight text-[var(--text)]">
						<span className="block">Know what</span>
						<span className="block">you can spend.</span>
					</h1>
					<p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
						Track daily expenses in seconds. Keep your monthly budget clear.
					</p>

					<div
						id="phone-info"
						className="mt-5 flex scroll-mt-20 items-center justify-center gap-2.5"
					>
						<button
							type="button"
							aria-pressed={infoTab === "why"}
							onClick={() => setInfoTab("why")}
							className={`ss-pressable ss-focus font-primary min-h-10 rounded-full border px-5 text-xs font-semibold ${
								infoTab === "why"
									? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
									: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
							}`}
						>
							Why...
						</button>
						<button
							type="button"
							aria-pressed={infoTab === "how"}
							onClick={() => setInfoTab("how")}
							className={`ss-pressable ss-focus font-primary min-h-10 rounded-full border px-5 text-xs font-semibold ${
								infoTab === "how"
									? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
									: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
							}`}
						>
							How...
						</button>
					</div>

					<div className="ss-surface mx-auto mt-4 max-w-sm rounded-2xl p-4 text-left">
						{infoTab === "why" ? (
							<>
								<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
									Student clarity first
								</p>
								<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
									Separate rent and fixed bills from what is safe to spend today, without messy
									spreadsheets.
								</p>
							</>
						) : (
							<>
								<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
									Simple monthly tracking
								</p>
								<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
									Set a budget, record expenses quickly, and review your monthly spending pace.
								</p>
							</>
						)}
					</div>
				</section>

				<section className="py-5">
					<div
						aria-label="Phone app structure preview"
						className="ss-surface mx-auto max-w-xs rounded-3xl p-4"
					>
						<div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
							<BrandMark compact showWordmark={false} />
							<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-muted)]">
								Preview
							</span>
						</div>

						<div className="mt-3.5 flex flex-col gap-2.5">
							<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
								<div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--text)]">
									<FontAwesomeIcon icon={faPenToSquare} className="text-[var(--text-muted)]" />
									<span className="font-primary uppercase">Expense entry</span>
								</div>
								<p className="mt-1 text-[11px] text-[var(--text-muted)]">
									Text to add daily expenses
								</p>
							</div>

							<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
								<div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--text)]">
									<FontAwesomeIcon icon={faMicrophone} className="text-[var(--text-muted)]" />
									<span className="font-primary uppercase">Voice entry</span>
								</div>
								<p className="mt-1 text-[11px] text-[var(--text-muted)]">
									Speak in English or Hinglish
								</p>
							</div>

							<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
								<div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[var(--text)]">
									<span className="inline-flex items-center gap-1.5">
										<FontAwesomeIcon icon={faWallet} className="text-[var(--text-muted)]" />
										<span className="font-primary uppercase">Safe to spend</span>
									</span>
									<span className="text-[10px] font-medium text-[var(--text-muted)]">
										Set your budget
									</span>
								</div>
							</div>
						</div>
					</div>
				</section>

				<section id="phone-how" className="mx-auto max-w-sm scroll-mt-20 pt-5">
					<h2 className="font-primary text-center text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						How it works
					</h2>
					<div className="mt-3 flex flex-col gap-2.5">
						{MOBILE_STEPS.map((item) => (
							<div key={item.step} className="ss-surface rounded-2xl p-4">
								<p className="font-display text-base font-bold text-[var(--text)]">{item.step}</p>
								<p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
									{item.description}
								</p>
							</div>
						))}
					</div>

					<div className="mt-6 flex justify-center">
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--accent)] bg-[var(--accent)] px-6 text-xs font-semibold text-[var(--accent-fg)]"
						>
							<span>Get started</span>
							<FontAwesomeIcon icon={faArrowRight} className="text-xs" />
						</Link>
					</div>
				</section>
			</main>

			<footer className="border-t border-[var(--border)]">
				<div className="flex items-center justify-between px-4 py-5 text-xs text-[var(--text-muted)]">
					<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
					<div className="flex items-center gap-4">
						<a href="#phone-how" className="ss-focus hover:text-[var(--text)]">
							How It Works
						</a>
						<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
							Sign In
						</Link>
					</div>
				</div>
			</footer>
		</div>
	);
}
