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
import { PublicHeader } from "./PublicHeader";

export function PublicLanding() {
	const [showDevPreview, setShowDevPreview] = useState(false);

	useEffect(() => {
		setShowDevPreview(isDevUiPreviewEnabled());
	}, []);

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<PublicHeader activeRoute="/" />

			<main className="mx-auto max-w-5xl px-4 sm:px-6">
				{/* Hero — sketch-aligned two-line display headline + concise statement */}
				<section className="ss-divider-bottom grid gap-8 py-10 sm:py-14 lg:grid-cols-12 lg:items-center">
					<div className="lg:col-span-7">
						<h1 className="font-display text-4xl font-bold leading-[1.06] text-[var(--text)] sm:text-5xl">
							<span className="block">Know what</span>
							<span className="block">you can spend.</span>
						</h1>
						<p className="mt-4 max-w-md text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
							Track expenses. Plan your budget. Spend with clarity.
						</p>

						<div className="mt-6 flex flex-wrap items-center gap-3">
							<Link
								href="/auth"
								className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--accent)] bg-[var(--accent)] px-6 text-xs font-semibold text-[var(--accent-fg)] sm:text-sm"
							>
								<span>Get started</span>
								<FontAwesomeIcon icon={faArrowRight} className="text-xs" />
							</Link>
							<a
								href="#how-it-works"
								className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] sm:text-sm"
							>
								How it works
							</a>
						</div>

						{/* Sketch quick pill anchors ("Why..." / "How...") */}
						<div className="mt-6 flex flex-wrap items-center gap-2.5">
							<a
								href="#about"
								className="ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full border border-dashed border-[var(--border-dashed)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
							>
								Why SmartSpend
							</a>
							<a
								href="#how-it-works"
								className="ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full border border-dashed border-[var(--border-dashed)] bg-[var(--surface)] px-4 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
							>
								How it works
							</a>
						</div>
					</div>

					{/* Visual product structure preview — zero fake financial figures */}
					<div className="lg:col-span-5">
						<div
							aria-label="SmartSpend interface structure preview"
							className="ss-surface rounded-3xl p-4 sm:p-5"
						>
							<div className="ss-divider-bottom flex items-center justify-between pb-3">
								<BrandMark compact showWordmark={false} />
								<span className="font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
									Safe to spend
								</span>
							</div>

							<div className="py-5 text-center">
								<p className="font-primary text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
									Monthly Capacity
								</p>
								<p className="font-display mt-1.5 text-2xl font-bold text-[var(--text)]">
									Set your budget
								</p>
							</div>

							<div className="ss-divider-top flex flex-col gap-3 pt-4">
								<div className="flex items-center justify-between rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs text-[var(--text-muted)]">
									<span>₹80 auto fare</span>
									<span className="font-primary text-[10px] uppercase">Text entry</span>
								</div>
								<div className="flex items-center justify-center py-1">
									<span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-sm text-[var(--text)]">
										<FontAwesomeIcon icon={faMicrophone} />
									</span>
								</div>
							</div>

							<div className="ss-divider-top mt-3 grid grid-cols-4 gap-1 pt-3 text-center text-[11px] text-[var(--text-muted)]">
								<span className="rounded-full bg-[var(--accent)] py-1.5 text-[var(--accent-fg)]">
									<FontAwesomeIcon icon={faHouse} />
								</span>
								<span className="py-1.5">
									<FontAwesomeIcon icon={faReceipt} />
								</span>
								<span className="py-1.5">
									<FontAwesomeIcon icon={faWallet} />
								</span>
								<span className="py-1.5">
									<FontAwesomeIcon icon={faChartSimple} />
								</span>
							</div>
						</div>
					</div>
				</section>

				{/* What SmartSpend does */}
				<section id="about" className="ss-divider-bottom py-10">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						What SmartSpend does
					</h2>
					<div className="mt-4 grid gap-4 md:grid-cols-3">
						<div className="ss-surface rounded-2xl p-5">
							<span
								aria-hidden="true"
								className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text)]"
							>
								<FontAwesomeIcon icon={faReceipt} />
							</span>
							<h3 className="font-primary mt-3 text-sm font-semibold text-[var(--text)]">
								Fast expense capture
							</h3>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Record expenses manually or via natural-language input built for everyday student
								spending.
							</p>
						</div>

						<div className="ss-surface rounded-2xl p-5">
							<span
								aria-hidden="true"
								className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text)]"
							>
								<FontAwesomeIcon icon={faWallet} />
							</span>
							<h3 className="font-primary mt-3 text-sm font-semibold text-[var(--text)]">
								Safe-to-spend focus
							</h3>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Keep rent, bills, and fixed commitments separate from what remains safe to spend.
							</p>
						</div>

						<div className="ss-surface rounded-2xl p-5">
							<span
								aria-hidden="true"
								className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-xs text-[var(--text)]"
							>
								<FontAwesomeIcon icon={faShieldHalved} />
							</span>
							<h3 className="font-primary mt-3 text-sm font-semibold text-[var(--text)]">
								Calm financial utility
							</h3>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Focused screens without crowded charts, ads, or distracting dashboard noise.
							</p>
						</div>
					</div>
				</section>

				{/* How it works */}
				<section id="how-it-works" className="ss-divider-bottom py-10">
					<h2 className="font-primary text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
						How it works
					</h2>
					<div className="mt-4 grid gap-4 md:grid-cols-3">
						<div className="ss-surface-secondary rounded-2xl p-5">
							<p className="font-display text-lg font-bold text-[var(--text)]">01 · Set budget</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Define your monthly limit and fixed commitments first.
							</p>
						</div>
						<div className="ss-surface-secondary rounded-2xl p-5">
							<p className="font-display text-lg font-bold text-[var(--text)]">02 · Log fast</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Add expenses in seconds from the home bar or quick sheet.
							</p>
						</div>
						<div className="ss-surface-secondary rounded-2xl p-5">
							<p className="font-display text-lg font-bold text-[var(--text)]">03 · Stay clear</p>
							<p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
								Review activity, remaining allowance, and scoped insights in one place.
							</p>
						</div>
					</div>
				</section>
			</main>

			<footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--text-muted)] sm:px-6">
				<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
				<div className="flex flex-wrap items-center gap-4">
					<Link href="/" className="ss-focus hover:text-[var(--text)]">
						Home
					</Link>
					<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
						Sign In
					</Link>
					{showDevPreview ? (
						<Link href="/home" className="ss-focus hover:text-[var(--text)]">
							UI Preview (Dev)
						</Link>
					) : null}
				</div>
			</footer>
		</div>
	);
}
