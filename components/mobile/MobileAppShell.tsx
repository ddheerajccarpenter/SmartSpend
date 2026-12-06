"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import { faLock, faPlus, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuickExpenseSheet } from "@/components/expense/QuickExpenseSheet";
import { MobileBottomNavigation } from "@/components/navigation/Navigation";
import { IconButton } from "@/components/ui/Buttons";
import { StatusPill } from "@/components/ui/States";

type MobileAppShellContext = {
	openQuickExpense: (initialText?: string) => void;
};

type MobileAppShellProps = {
	children: ReactNode | ((ctx: MobileAppShellContext) => ReactNode);
};

export function MobileAppShell({ children }: MobileAppShellProps) {
	const pathname = usePathname();
	const onSettings = pathname.startsWith("/settings");
	const [sheetOpen, setSheetOpen] = useState(false);
	const [sheetInitialText, setSheetInitialText] = useState("");
	const isDevPreview = isDevUiPreviewEnabled();

	const openQuickExpense = useCallback((initialText = "") => {
		setSheetInitialText(initialText);
		setSheetOpen(true);
	}, []);

	if (!isDevPreview) {
		return (
			<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
				<header className="ss-divider-bottom flex h-14 items-center justify-between px-4">
					<Link href="/" aria-label="SmartSpend Home" className="ss-focus rounded-full">
						<BrandMark compact showWordmark={false} />
					</Link>
					<div className="flex items-center gap-2">
						<ThemeToggle variant="compact" />
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-fg)]"
						>
							Sign In
						</Link>
					</div>
				</header>
				<main className="px-4 py-14 text-center">
					<span
						aria-hidden="true"
						className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-sm"
					>
						<FontAwesomeIcon icon={faLock} />
					</span>
					<div>
						<StatusPill tone="warning">Authentication Required</StatusPill>
					</div>
					<h1 className="font-display mt-3 text-xl font-bold text-[var(--text)]">
						Sign in to continue
					</h1>
					<p className="mt-1.5 text-xs text-[var(--text-muted)]">
						Protected screens require Phase 2 authentication in production.
					</p>
					<div className="mt-5 flex justify-center gap-2.5">
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-fg)]"
						>
							Sign In
						</Link>
						<Link
							href="/"
							className="ss-pressable ss-focus font-primary inline-flex min-h-11 items-center rounded-full border border-[var(--border)] bg-[var(--surface)] px-5 text-xs font-semibold text-[var(--text)]"
						>
							Home
						</Link>
					</div>
				</main>
			</div>
		);
	}

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			{/* Phone Header (Sketch 3 bottom-left: circular logo left, account icon right, dotted line) */}
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
				<div className="flex h-14 items-center justify-between gap-2 px-4">
					<Link href="/home" aria-label="SmartSpend Home" className="ss-focus rounded-full">
						<BrandMark compact showWordmark={false} />
					</Link>
					<div className="flex items-center gap-1.5">
						<IconButton
							icon={faPlus}
							label="Quick add expense"
							variant="accent"
							size="sm"
							onClick={() => openQuickExpense("")}
						/>
						<ThemeToggle variant="compact" />
						<Link
							href={onSettings ? "/home" : "/settings"}
							aria-label={onSettings ? "Back to Home" : "Account"}
							className={`ss-pressable ss-focus inline-flex h-10 w-10 items-center justify-center rounded-full border text-sm ${
								onSettings
									? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
									: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
							}`}
						>
							<FontAwesomeIcon icon={faUser} />
						</Link>
					</div>
				</div>
			</header>

			<main className="ss-main-mobile-clearance px-4 pt-4">
				{typeof children === "function" ? children({ openQuickExpense }) : children}
			</main>

			<MobileBottomNavigation />

			<QuickExpenseSheet
				open={sheetOpen}
				onClose={() => setSheetOpen(false)}
				initialText={sheetInitialText}
				presentation="sheet"
			/>
		</div>
	);
}
