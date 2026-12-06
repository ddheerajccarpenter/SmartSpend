"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import { faLock } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuickExpenseSheet } from "@/components/expense/QuickExpenseSheet";
import { AppHeader, MobileBottomNavigation } from "@/components/navigation/Navigation";
import { StatusPill } from "@/components/ui/States";

type AppShellRenderContext = {
	openQuickExpense: (initialText?: string) => void;
};

type AppShellProps = {
	children: ReactNode | ((ctx: AppShellRenderContext) => ReactNode);
};

export function AppShell({ children }: AppShellProps) {
	const [mounted, setMounted] = useState(false);
	const [sheetOpen, setSheetOpen] = useState(false);
	const [sheetInitialText, setSheetInitialText] = useState("");
	const isDevPreview = isDevUiPreviewEnabled();

	useEffect(() => {
		setMounted(true);
	}, []);

	const openQuickExpense = useCallback((initialText = "") => {
		setSheetInitialText(initialText);
		setSheetOpen(true);
	}, []);

	if (!isDevPreview) {
		return (
			<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
				<header className="ss-divider-bottom">
					<div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
						<Link href="/" className="ss-focus rounded-full">
							<BrandMark />
						</Link>
						<div className="flex items-center gap-2">
							<ThemeToggle variant="compact" />
							<Link
								href="/auth"
								className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-fg)]"
							>
								Sign In
							</Link>
						</div>
					</div>
				</header>

				<main className="mx-auto flex max-w-lg flex-col items-center px-4 py-16 text-center">
					<span
						aria-hidden="true"
						className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-base text-[var(--text)]"
					>
						<FontAwesomeIcon icon={faLock} />
					</span>
					<StatusPill tone="warning">Authentication Required</StatusPill>
					<h1 className="font-display mt-4 text-2xl font-bold text-[var(--text)]">
						Sign in to open SmartSpend
					</h1>
					<p className="mt-2 text-sm text-[var(--text-muted)]">
						Protected application screens require Phase 2 authentication in production builds.
					</p>
					<div className="mt-6 flex flex-wrap justify-center gap-3">
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-fg)]"
						>
							Go to Sign In
						</Link>
						<Link
							href="/"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)]"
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
			<AppHeader onQuickAdd={() => openQuickExpense("")} isPreviewMode={mounted} />

			<main className="ss-main-mobile-clearance mx-auto w-full max-w-5xl px-4 pt-5 sm:px-6 sm:pt-7">
				{typeof children === "function" ? children({ openQuickExpense }) : children}
			</main>

			<MobileBottomNavigation />

			<QuickExpenseSheet
				open={sheetOpen}
				onClose={() => setSheetOpen(false)}
				initialText={sheetInitialText}
			/>
		</div>
	);
}
