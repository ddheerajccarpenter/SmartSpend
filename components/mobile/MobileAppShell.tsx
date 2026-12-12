"use client";

import { faPlus, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { FinanceProvider, useFinance } from "@/lib/finance/client-context";
import type { ExpensePrefillDraft } from "@/lib/gemini/use-expense-ai";
import { useTabWorkspace } from "@/lib/navigation/tab-context";
import type { ExpenseRow } from "@/lib/supabase/types";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuickExpenseSheet } from "@/components/expense/QuickExpenseSheet";
import { GlassButton } from "@/components/liquid-glass";
import { MobileBottomNavigation } from "@/components/navigation/Navigation";
import { IconButton, SecondaryButton } from "@/components/ui/Buttons";
import { ErrorState, LoadingSkeleton, skeletonVariantForPath } from "@/components/ui/States";

export type MobileAppShellContext = {
	openQuickExpense: (
		initial?: string | ExpensePrefillDraft,
		editingExpense?: ExpenseRow | null,
	) => void;
};

type MobileAppShellProps = {
	children: ReactNode | ((ctx: MobileAppShellContext) => ReactNode);
};

function MobileAppShellInner({ children }: MobileAppShellProps) {
	const nextPathname = usePathname();
	const tabWorkspace = useTabWorkspace();
	const pathname = tabWorkspace?.pathname ?? nextPathname;
	const router = useRouter();
	const onSettings = pathname.startsWith("/settings");
	const { summary, loading, error, unauthorized, refresh } = useFinance();

	const [sheetOpen, setSheetOpen] = useState(false);
	const [sheetInitialText, setSheetInitialText] = useState("");
	const [sheetInitialDraft, setSheetInitialDraft] = useState<ExpensePrefillDraft | null>(null);
	const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);

	useEffect(() => {
		if (unauthorized) {
			router.replace(`/auth?next=${encodeURIComponent(pathname || "/home")}`);
		}
	}, [unauthorized, pathname, router]);

	// A fixed dock and sheets otherwise sit behind the on-screen keyboard in mobile browsers.
	useEffect(() => {
		const viewport = window.visualViewport;
		if (!viewport) return;
		const root = document.documentElement;
		const sync = () => {
			const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
			const editing = document.activeElement?.matches("input, textarea, [contenteditable=true]");
			if (editing && viewport.scale === 1 && window.innerHeight - viewport.height > 100) {
				root.style.setProperty("--ss-viewport-height", `${viewport.height}px`);
				root.style.setProperty("--ss-keyboard-inset", `${inset}px`);
				root.setAttribute("data-keyboard", "open");
			} else {
				clear();
			}
		};
		function clear() {
			root.style.removeProperty("--ss-viewport-height");
			root.style.removeProperty("--ss-keyboard-inset");
			root.removeAttribute("data-keyboard");
		}
		sync();
		viewport.addEventListener("resize", sync);
		viewport.addEventListener("scroll", sync);
		document.addEventListener("focusin", sync);
		return () => {
			viewport.removeEventListener("resize", sync);
			viewport.removeEventListener("scroll", sync);
			document.removeEventListener("focusin", sync);
			clear();
		};
	}, []);

	const openQuickExpense = useCallback(
		(initial: string | ExpensePrefillDraft = "", expense: ExpenseRow | null = null) => {
			if (typeof initial === "string") {
				setSheetInitialText(initial);
				setSheetInitialDraft(null);
			} else {
				setSheetInitialText(initial.description ?? "");
				setSheetInitialDraft(initial);
			}
			setEditingExpense(expense);
			setSheetOpen(true);
		},
		[],
	);

	return (
		<div className="flex min-h-dvh w-full min-w-0 flex-col text-[var(--text)]">
			<header className="ss-divider-bottom ss-header sticky top-0 z-30">
				<div className="flex h-14 items-center justify-between gap-2 px-4">
					<Link
						href="/home"
						onClick={(event) => tabWorkspace?.onTabLinkClick("/home", event)}
						aria-label="SmartSpend Home"
						className="ss-focus rounded-full"
					>
						<BrandMark compact showWordmark={false} />
					</Link>
					<div className="flex items-center gap-1.5">
						{pathname !== "/home" && (
							<IconButton
								icon={faPlus}
								label="Quick add expense"
								variant="accent"
								size="sm"
								disabled={unauthorized || !summary}
								onClick={() => openQuickExpense("", null)}
							/>
						)}
						{pathname === "/home" && <ThemeToggle variant="compact" />}
						<GlassButton
							asChild
							material={onSettings ? "tinted" : "clear"}
							tint={0.68}
							size="sm"
							tempo="quick"
							className={`!h-11 !w-11 !px-0 ${
								onSettings ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
							}`}
						>
							<Link
								href={onSettings ? "/home" : "/settings"}
								onClick={(event) =>
									tabWorkspace?.onTabLinkClick(onSettings ? "/home" : "/settings", event)
								}
								aria-label={onSettings ? "Back to Home" : "Account"}
							>
								<FontAwesomeIcon icon={faUser} />
							</Link>
						</GlassButton>
					</div>
				</div>
			</header>

			<main className="ss-main-mobile-clearance mx-auto flex w-full min-w-0 max-w-2xl flex-1 flex-col items-center px-3 pt-4 min-[360px]:px-4">
				{unauthorized ? (
					<div className="my-auto w-full py-12 text-center">
						<p className="text-xs text-[var(--text-muted)]">Redirecting to sign in...</p>
						<GlassButton
							asChild
							material="tinted"
							size="sm"
							className="font-primary mt-3 bg-[var(--accent)] text-[var(--accent-fg)]"
						>
							<Link href="/auth">Sign in</Link>
						</GlassButton>
					</div>
				) : loading && !summary ? (
					<div className="w-full min-w-0">
						<LoadingSkeleton
							variant={skeletonVariantForPath(pathname)}
							rows={4}
							label="Loading SmartSpend"
						/>
					</div>
				) : error && !summary ? (
					<div className="w-full min-w-0">
						<ErrorState
							title="Unable to load data"
							description={error}
							action={
								<SecondaryButton size="sm" onClick={() => void refresh()}>
									Retry
								</SecondaryButton>
							}
						/>
					</div>
				) : (
					<div key={pathname} className="ss-page-enter w-full min-w-0">
						{typeof children === "function" ? children({ openQuickExpense }) : children}
					</div>
				)}
			</main>

			<MobileBottomNavigation />

			<QuickExpenseSheet
				open={sheetOpen}
				onClose={() => setSheetOpen(false)}
				initialText={sheetInitialText}
				initialDraft={sheetInitialDraft}
				editingExpense={editingExpense}
				presentation="sheet"
			/>
		</div>
	);
}

export function MobileAppShell({ children }: MobileAppShellProps) {
	return (
		<FinanceProvider>
			<MobileAppShellInner>{children}</MobileAppShellInner>
		</FinanceProvider>
	);
}
