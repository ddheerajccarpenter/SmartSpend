"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { faLock, faPlus, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuickExpenseSheet } from "@/components/expense/QuickExpenseSheet";
import { ActiveNavigationPill } from "@/components/navigation/Navigation";
import { PrimaryButton } from "@/components/ui/Buttons";
import { StatusPill } from "@/components/ui/States";

type DesktopAppShellContext = {
	openQuickExpense: (initialText?: string) => void;
};

type DesktopAppShellProps = {
	children: ReactNode | ((ctx: DesktopAppShellContext) => ReactNode);
};

function DesktopBottomDock() {
	const pathname = usePathname();
	const routeIndex = APP_NAV_DESTINATIONS.findIndex((item) => pathname.startsWith(item.href));
	const [bumpKey, setBumpKey] = useState(() => pathname);

	useEffect(() => {
		setBumpKey(`${pathname}-${Date.now()}`);
	}, [pathname]);

	return (
		<nav
			aria-label="Desktop primary navigation"
			className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-6"
		>
			<div className="pointer-events-auto relative grid w-full max-w-lg grid-cols-4 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 p-1.5 backdrop-blur-sm">
				<ActiveNavigationPill
					activeIndex={routeIndex}
					totalCount={APP_NAV_DESTINATIONS.length}
					bumpKey={bumpKey}
					isDragging={false}
				/>
				{APP_NAV_DESTINATIONS.map((item) => {
					const active = pathname.startsWith(item.href);
					return (
						<Link
							key={item.href}
							href={item.href}
							aria-current={active ? "page" : undefined}
							className={`ss-focus font-primary relative z-10 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold transition-colors duration-150 ${
								active
									? "text-[var(--accent-fg)]"
									: "text-[var(--text-muted)] hover:text-[var(--text)]"
							}`}
						>
							<FontAwesomeIcon icon={item.icon} className="text-xs" />
							<span>{item.label}</span>
						</Link>
					);
				})}
			</div>
		</nav>
	);
}

export function DesktopAppShell({ children }: DesktopAppShellProps) {
	const pathname = usePathname();
	const onSettings = pathname.startsWith("/settings");
	const [mounted, setMounted] = useState(false);
	const [dialogOpen, setDialogOpen] = useState(false);
	const [dialogInitialText, setDialogInitialText] = useState("");
	const isDevPreview = isDevUiPreviewEnabled();

	useEffect(() => {
		setMounted(true);
	}, []);

	const openQuickExpense = useCallback((initialText = "") => {
		setDialogInitialText(initialText);
		setDialogOpen(true);
	}, []);

	if (!isDevPreview) {
		return (
			<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
				<header className="ss-divider-bottom">
					<div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-8">
						<Link href="/" className="ss-focus rounded-full">
							<BrandMark />
						</Link>
						<div className="flex items-center gap-3">
							<ThemeToggle variant="compact" />
							<Link
								href="/auth"
								className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-fg)]"
							>
								Sign In
							</Link>
						</div>
					</div>
				</header>
				<main className="mx-auto max-w-lg px-8 py-20 text-center">
					<span
						aria-hidden="true"
						className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-base"
					>
						<FontAwesomeIcon icon={faLock} />
					</span>
					<div>
						<StatusPill tone="warning">Authentication Required</StatusPill>
					</div>
					<h1 className="font-display mt-4 text-3xl font-bold text-[var(--text)]">
						Sign in to open SmartSpend
					</h1>
					<p className="mt-2 text-sm text-[var(--text-muted)]">
						Protected application screens require Phase 2 authentication in production builds.
					</p>
					<div className="mt-6 flex justify-center gap-3">
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-6 text-xs font-semibold text-[var(--accent-fg)]"
						>
							Go to Sign In
						</Link>
						<Link
							href="/"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-6 text-xs font-semibold text-[var(--text)]"
						>
							Back Home
						</Link>
					</div>
				</main>
			</div>
		);
	}

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			{/* PC/Desktop Header (Image 5 bottom: Logo left, wide Account toggle pill right, dotted line) */}
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
				<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-8">
					<div className="flex items-center gap-3">
						<Link href="/home" className="ss-focus rounded-full">
							<BrandMark />
						</Link>
						{mounted ? (
							<span className="font-primary rounded-full border border-dashed border-[var(--border-dashed)] px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
								Phase 1 PC Preview
							</span>
						) : null}
					</div>

					<div className="flex items-center gap-3">
						<PrimaryButton size="sm" onClick={() => openQuickExpense("")}>
							<FontAwesomeIcon icon={faPlus} className="text-xs" />
							<span>Add expense</span>
						</PrimaryButton>
						<ThemeToggle variant="compact" />
						<Link
							href={onSettings ? "/home" : "/settings"}
							aria-label={onSettings ? "Back to Home" : "Open Account and Settings"}
							className={`ss-pressable ss-focus font-primary inline-flex min-h-10 min-w-36 items-center justify-center gap-2 rounded-full border px-5 text-xs font-semibold ${
								onSettings
									? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
									: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
							}`}
						>
							<FontAwesomeIcon icon={faUser} className="text-xs" />
							<span>{onSettings ? "Home" : "Account"}</span>
						</Link>
					</div>
				</div>
			</header>

			<main className="mx-auto w-full max-w-6xl px-8 pb-28 pt-8">
				{typeof children === "function" ? children({ openQuickExpense }) : children}
			</main>

			{/* Desktop Snap-Bump Bottom Dock (Image 5: "Snap bump to Next Page") */}
			<DesktopBottomDock />

			<QuickExpenseSheet
				open={dialogOpen}
				onClose={() => setDialogOpen(false)}
				initialText={dialogInitialText}
				presentation="modal"
			/>
		</div>
	);
}
