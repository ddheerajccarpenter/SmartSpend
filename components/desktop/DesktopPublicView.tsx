"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import {
	faArrowRight,
	faChartSimple,
	faHouse,
	faMicrophone,
	faReceipt,
	faShieldHalved,
	faWallet,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";

type DesktopPublicHeaderProps = {
	activeRoute: "/" | "/auth";
};

export function DesktopPublicHeader({ activeRoute }: DesktopPublicHeaderProps) {
	const [showDevPreview, setShowDevPreview] = useState(false);

	useEffect(() => {
		setShowDevPreview(isDevUiPreviewEnabled());
	}, []);

	return (
		<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
			<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-8">
				<Link href="/" className="ss-focus rounded-full">
					<BrandMark />
				</Link>

				<div className="flex items-center gap-3">
					{/* Unified desktop pill navigation (Image 5 top: Home | About / How | Sign In / Up) */}
					<nav
						aria-label="Desktop public navigation"
						className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
					>
						<Link
							href="/"
							aria-current={activeRoute === "/" ? "page" : undefined}
							className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold ${
								activeRoute === "/"
									? "bg-[var(--accent)] text-[var(--accent-fg)]"
									: "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
							}`}
						>
							Home
						</Link>
						<Link
							href="/#desktop-about"
							className="ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
						>
							About
						</Link>
						<Link
							href="/#desktop-how"
							className="ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
						>
							How it Works
						</Link>
						<Link
							href="/auth"
							aria-current={activeRoute === "/auth" ? "page" : undefined}
							className={`ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold ${
								activeRoute === "/auth"
									? "bg-[var(--accent)] text-[var(--accent-fg)]"
									: "text-[var(--text)] hover:bg-[var(--surface-2)]"
							}`}
						>
							Sign In / Up
						</Link>
					</nav>

					{showDevPreview ? (
						<Link
							href="/home"
							className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-dashed border-[var(--border-dashed)] px-3.5 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)]"
						>
							PC UI Preview
						</Link>
					) : null}

					<ThemeToggle variant="compact" />
				</div>
			</div>
		</header>
	);
}

export function DesktopPublicView() {
	const [showDevPreview, setShowDevPreview] = useState(false);

	useEffect(() => {
		setShowDevPreview(isDevUiPreviewEnabled());
	}, []);

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<DesktopPublicHeader activeRoute="/" />

			<main className="mx-auto max-w-6xl px-8">
				{/* Wide PC Hero + Desktop Product Wireframe Preview */}
				<section className="ss-divider-bottom grid grid-cols-12 items-center gap-10 py-14">
					<div className="col-span-7">
						<h1 className="font-display text-5xl font-bold leading-[1.06] text-[var(--text)] xl:text-6xl">
							<span className="block">Know what</span>
							<span className="block">you can spend.</span>
						</h1>
						<p className="mt-5 max-w-lg text-base leading-relaxed text-[var(--text-muted)]">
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
								className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
							>
								How it works
							</a>
						</div>
					</div>

					{/* Desktop workspace preview matching Image 5 bottom (zero fake data) */}
					<div className="col-span-5">
						<div aria-label="Desktop workspace preview" className="ss-surface rounded-3xl p-5">
							<div className="ss-divider-bottom flex items-center justify-between pb-3">
								<BrandMark compact />
								<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-1 text-[11px] font-semibold text-[var(--text)]">
									Account
								</span>
							</div>

							<div className="py-5">
								<div className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
									Text to add expense... (local language)
								</div>
								<p className="my-2.5 text-center text-[11px] font-semibold uppercase text-[var(--text-muted)]">
									Or
								</p>
								<div className="flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
									<FontAwesomeIcon icon={faMicrophone} />
									<span>Say in local language</span>
								</div>
							</div>

							<div className="ss-divider-top flex items-center justify-between pt-3 text-xs text-[var(--text-muted)]">
								<span>Safe to spend: Set your budget</span>
								<div className="flex items-center gap-2">
									<span className="rounded-full bg-[var(--accent)] px-2.5 py-1 text-[10px] text-[var(--accent-fg)]">
										<FontAwesomeIcon icon={faHouse} />
									</span>
									<FontAwesomeIcon icon={faReceipt} />
									<FontAwesomeIcon icon={faWallet} />
									<FontAwesomeIcon icon={faChartSimple} />
								</div>
							</div>
						</div>
					</div>
				</section>

				{/* What SmartSpend does */}
				<section id="desktop-about" className="ss-divider-bottom py-12">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						What SmartSpend does
					</h2>
					<div className="mt-5 grid grid-cols-3 gap-5">
						<div className="ss-surface rounded-2xl p-6">
							<FontAwesomeIcon icon={faReceipt} className="text-sm text-[var(--text)]" />
							<h3 className="font-primary mt-3 text-sm font-semibold text-[var(--text)]">
								Fast expense capture
							</h3>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Type naturally in English or Hinglish, or enter details manually in one clean panel.
							</p>
						</div>
						<div className="ss-surface rounded-2xl p-6">
							<FontAwesomeIcon icon={faWallet} className="text-sm text-[var(--text)]" />
							<h3 className="font-primary mt-3 text-sm font-semibold text-[var(--text)]">
								Safe-to-spend clarity
							</h3>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Reserve fixed monthly commitments before calculating your remaining allowance.
							</p>
						</div>
						<div className="ss-surface rounded-2xl p-6">
							<FontAwesomeIcon icon={faShieldHalved} className="text-sm text-[var(--text)]" />
							<h3 className="font-primary mt-3 text-sm font-semibold text-[var(--text)]">
								Focused financial tool
							</h3>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								No crowded charts, decorative gradients, or generic finance clutter.
							</p>
						</div>
					</div>
				</section>

				{/* How it works */}
				<section id="desktop-how" className="ss-divider-bottom py-12">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						How it works
					</h2>
					<div className="mt-5 grid grid-cols-3 gap-5">
						<div className="ss-surface-secondary rounded-2xl p-6">
							<p className="font-display text-lg font-bold text-[var(--text)]">01 · Set budget</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Define monthly spending limits and fixed commitments.
							</p>
						</div>
						<div className="ss-surface-secondary rounded-2xl p-6">
							<p className="font-display text-lg font-bold text-[var(--text)]">02 · Add expenses</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Record transactions from the central desktop bar or quick modal.
							</p>
						</div>
						<div className="ss-surface-secondary rounded-2xl p-6">
							<p className="font-display text-lg font-bold text-[var(--text)]">03 · Review pace</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Track category activity and verified insights over time.
							</p>
						</div>
					</div>
				</section>
			</main>

			<footer className="mx-auto flex max-w-6xl items-center justify-between px-8 py-6 text-xs text-[var(--text-muted)]">
				<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
				<div className="flex items-center gap-5">
					<Link href="/" className="ss-focus hover:text-[var(--text)]">
						Home
					</Link>
					<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
						Sign In
					</Link>
					{showDevPreview ? (
						<Link href="/home" className="ss-focus hover:text-[var(--text)]">
							PC UI Preview (Dev)
						</Link>
					) : null}
				</div>
			</footer>
		</div>
	);
}
