"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import {
	faArrowRight,
	faBars,
	faChartSimple,
	faHouse,
	faMicrophone,
	faReceipt,
	faWallet,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { IconButton } from "@/components/ui/Buttons";

export function MobilePublicView() {
	const [menuOpen, setMenuOpen] = useState(false);
	const [infoTab, setInfoTab] = useState<"why" | "how">("why");
	const [showDevPreview, setShowDevPreview] = useState(false);

	useEffect(() => {
		setShowDevPreview(isDevUiPreviewEnabled());
	}, []);

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			{/* Phone Header (Sketch 3 top-left: circular logo left, Sign In + Hamburger right, dotted divider) */}
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
				<div className="flex h-14 items-center justify-between gap-2 px-4">
					<Link href="/" aria-label="SmartSpend Home" className="ss-focus shrink-0 rounded-full">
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
						className="ss-divider-top bg-[var(--surface)] px-4 py-3"
					>
						<div className="flex flex-col gap-1">
							<Link
								href="/"
								onClick={() => setMenuOpen(false)}
								className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
							>
								Home
							</Link>
							<a
								href="#phone-info"
								onClick={() => {
									setInfoTab("why");
									setMenuOpen(false);
								}}
								className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
							>
								Why SmartSpend
							</a>
							<a
								href="#phone-info"
								onClick={() => {
									setInfoTab("how");
									setMenuOpen(false);
								}}
								className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
							>
								How it works
							</a>
							<Link
								href="/auth"
								onClick={() => setMenuOpen(false)}
								className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
							>
								Sign In / Up
							</Link>
							{showDevPreview ? (
								<Link
									href="/home"
									onClick={() => setMenuOpen(false)}
									className="ss-focus font-primary flex min-h-11 items-center rounded-2xl border border-dashed border-[var(--border-dashed)] px-3 text-xs font-semibold text-[var(--text-muted)]"
								>
									Phone UI Preview (Dev)
								</Link>
							) : null}
						</div>
					</nav>
				) : null}
			</header>

			<main className="px-4 pb-10">
				{/* About app — "with two words on above and two down" (Sketch 3) */}
				<section className="ss-divider-bottom py-8 text-center">
					<h1 className="font-display text-3xl font-bold leading-tight text-[var(--text)]">
						<span className="block">Know what</span>
						<span className="block">you can spend.</span>
					</h1>
					<p className="mx-auto mt-3 max-w-xs text-xs leading-relaxed text-[var(--text-muted)]">
						Track daily expenses in seconds. Keep your monthly budget clear.
					</p>

					{/* Side-by-side Why... / How... pills (Sketch 3) */}
					<div id="phone-info" className="mt-5 flex items-center justify-center gap-2.5">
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
								<p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
									Separate rent and fixed bills from what is safe to spend today, without messy
									spreadsheets.
								</p>
							</>
						) : (
							<>
								<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
									Type or tap in seconds
								</p>
								<p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
									Set a budget, log expenses in English or Hinglish, and review your monthly pace.
								</p>
							</>
						)}
					</div>
				</section>

				{/* "Less text, More visuals" section (Sketch 3) */}
				<section className="ss-divider-bottom py-7">
					<p className="font-primary mb-3 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
						App preview
					</p>
					<div
						aria-label="Phone app structure preview"
						className="ss-surface mx-auto max-w-xs rounded-3xl p-4"
					>
						<div className="ss-divider-bottom flex items-center justify-between pb-2.5">
							<BrandMark compact showWordmark={false} />
							<span className="font-primary text-[10px] font-semibold uppercase text-[var(--text-muted)]">
								Safe to spend
							</span>
						</div>
						<div className="py-4 text-center">
							<p className="font-display text-lg font-bold text-[var(--text)]">Set your budget</p>
							<div className="mt-3 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2 text-xs text-[var(--text-muted)]">
								₹80 auto fare
							</div>
							<div className="mt-3 flex justify-center">
								<span className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm text-[var(--text)]">
									<FontAwesomeIcon icon={faMicrophone} />
								</span>
							</div>
						</div>
						<div className="ss-divider-top grid grid-cols-4 gap-1 pt-2.5 text-center text-xs text-[var(--text-muted)]">
							<span className="rounded-full bg-[var(--accent)] py-1 text-[var(--accent-fg)]">
								<FontAwesomeIcon icon={faHouse} />
							</span>
							<span className="py-1">
								<FontAwesomeIcon icon={faReceipt} />
							</span>
							<span className="py-1">
								<FontAwesomeIcon icon={faWallet} />
							</span>
							<span className="py-1">
								<FontAwesomeIcon icon={faChartSimple} />
							</span>
						</div>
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

			<footer className="flex items-center justify-between px-4 py-5 text-xs text-[var(--text-muted)]">
				<span className="font-primary font-semibold text-[var(--text)]">SmartSpend</span>
				<div className="flex items-center gap-3">
					<Link href="/auth" className="ss-focus hover:text-[var(--text)]">
						Sign In
					</Link>
					{showDevPreview ? (
						<Link href="/home" className="ss-focus hover:text-[var(--text)]">
							Preview
						</Link>
					) : null}
				</div>
			</footer>
		</div>
	);
}
