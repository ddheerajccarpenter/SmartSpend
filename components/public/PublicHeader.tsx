"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { IconButton } from "@/components/ui/Buttons";

type PublicHeaderProps = {
	activeRoute: "/" | "/auth";
};

export function PublicHeader({ activeRoute }: PublicHeaderProps) {
	const [menuOpen, setMenuOpen] = useState(false);
	const [showDevPreview, setShowDevPreview] = useState(false);

	useEffect(() => {
		setShowDevPreview(isDevUiPreviewEnabled());
	}, []);

	return (
		<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
			<div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
				<Link href="/" className="ss-focus shrink-0 rounded-full">
					<BrandMark compact />
				</Link>

				<nav
					aria-label="Public desktop navigation"
					className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 md:inline-flex"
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
						href="/#about"
						className="ss-pressable ss-focus font-primary inline-flex min-h-9 items-center rounded-full px-4 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
					>
						About
					</Link>
					<Link
						href="/#how-it-works"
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

				<div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
					{showDevPreview ? (
						<Link
							href="/home"
							className="ss-pressable ss-focus font-primary hidden min-h-10 items-center rounded-full border border-dashed border-[var(--border-dashed)] px-3.5 text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text)] lg:inline-flex"
						>
							UI Preview
						</Link>
					) : null}
					<ThemeToggle variant="compact" />
					<Link
						href="/auth"
						className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] md:hidden"
					>
						Sign In
					</Link>
					<IconButton
						icon={menuOpen ? faXmark : faBars}
						label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
						aria-expanded={menuOpen}
						size="sm"
						onClick={() => setMenuOpen((prev) => !prev)}
						className="md:hidden"
					/>
				</div>
			</div>

			{menuOpen ? (
				<nav
					aria-label="Public mobile navigation"
					className="ss-divider-top bg-[var(--surface)] px-4 py-3 md:hidden"
				>
					<div className="flex flex-col gap-1.5">
						<Link
							href="/"
							onClick={() => setMenuOpen(false)}
							className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
						>
							Home
						</Link>
						<Link
							href="/#about"
							onClick={() => setMenuOpen(false)}
							className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
						>
							About
						</Link>
						<Link
							href="/#how-it-works"
							onClick={() => setMenuOpen(false)}
							className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
						>
							How it Works
						</Link>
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
								className="ss-focus font-primary flex min-h-11 items-center rounded-2xl border border-dashed border-[var(--border-dashed)] px-3 text-xs font-semibold text-[var(--text-muted)] hover:bg-[var(--surface-2)]"
							>
								UI Preview (Dev Only)
							</Link>
						) : null}
					</div>
				</nav>
			) : null}
		</header>
	);
}
