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
import { LiquidNavigationDock } from "@/components/navigation/Navigation";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { ErrorState, LoadingSkeleton, skeletonVariantForPath } from "@/components/ui/States";

export type DesktopAppShellContext = {
	openQuickExpense: (
		initial?: string | ExpensePrefillDraft,
		editingExpense?: ExpenseRow | null,
	) => void;
};

type DesktopAppShellProps = {
	children: ReactNode | ((ctx: DesktopAppShellContext) => ReactNode);
};

function DesktopBottomDock() {
	return (
		<nav
			aria-label="Desktop primary navigation"
			className="pointer-events-none fixed inset-x-0 bottom-5 z-40 flex justify-center px-6"
		>
			<LiquidNavigationDock variant="desktop" />
		</nav>
	);
}

function DesktopAppShellInner({ children }: DesktopAppShellProps) {
	const nextPathname = usePathname();
	const tabWorkspace = useTabWorkspace();
	const pathname = tabWorkspace?.pathname ?? nextPathname;
	const router = useRouter();
	const onSettings = pathname.startsWith("/settings");
	const { summary, loading, error, unauthorized, refresh } = useFinance();

	const [dialogOpen, setDialogOpen] = useState(false);
	const [dialogInitialText, setDialogInitialText] = useState("");
	const [dialogInitialDraft, setDialogInitialDraft] = useState<ExpensePrefillDraft | null>(null);
	const [editingExpense, setEditingExpense] = useState<ExpenseRow | null>(null);

	useEffect(() => {
		if (unauthorized) {
			router.replace(`/auth?next=${encodeURIComponent(pathname || "/home")}`);
		}
	}, [unauthorized, pathname, router]);

	const openQuickExpense = useCallback(
		(initial: string | ExpensePrefillDraft = "", expense: ExpenseRow | null = null) => {
			if (typeof initial === "string") {
				setDialogInitialText(initial);
				setDialogInitialDraft(null);
			} else {
				setDialogInitialText(initial.description ?? "");
				setDialogInitialDraft(initial);
			}
			setEditingExpense(expense);
			setDialogOpen(true);
		},
		[],
	);

	return (
		<div className="flex min-h-dvh w-full min-w-0 flex-col text-[var(--text)]">
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]">
				<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-8">
					<Link
						href="/home"
						onClick={(event) => tabWorkspace?.onTabLinkClick("/home", event)}
						className="ss-focus rounded-full"
					>
						<BrandMark />
					</Link>

					<div className="flex items-center gap-3">
						{pathname !== "/home" && (
							<PrimaryButton
								size="sm"
								disabled={unauthorized || !summary}
								onClick={() => openQuickExpense("", null)}
							>
								<FontAwesomeIcon icon={faPlus} className="text-xs" />
								<span>Add expense</span>
							</PrimaryButton>
						)}
						{pathname === "/home" && <ThemeToggle variant="compact" />}
						<GlassButton
							asChild
							material={onSettings ? "tinted" : "clear"}
							tint={0.68}
							size="sm"
							tempo="quick"
							className={`font-primary !h-10 min-w-36 !px-5 text-xs ${
								onSettings ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
							}`}
						>
							<Link
								href={onSettings ? "/home" : "/settings"}
								onClick={(event) =>
									tabWorkspace?.onTabLinkClick(onSettings ? "/home" : "/settings", event)
								}
								aria-label={onSettings ? "Back to Home" : "Open Account and Settings"}
							>
								<FontAwesomeIcon icon={faUser} className="text-xs" />
								<span>{onSettings ? "Home" : "Account"}</span>
							</Link>
						</GlassButton>
					</div>
				</div>
			</header>

			<main className="mx-auto flex w-full min-w-0 max-w-6xl flex-1 flex-col items-center px-8 pb-28 pt-8">
				{unauthorized ? (
					<div className="my-auto w-full py-16 text-center">
						<p className="text-sm text-[var(--text-muted)]">Redirecting to sign in...</p>
						<GlassButton
							asChild
							material="tinted"
							size="md"
							className="font-primary mt-4 bg-[var(--accent)] text-[var(--accent-fg)]"
						>
							<Link href="/auth">Sign In</Link>
						</GlassButton>
					</div>
				) : loading && !summary ? (
					<div className="my-auto w-full min-w-0">
						<LoadingSkeleton
							variant={skeletonVariantForPath(pathname)}
							rows={4}
							label="Loading SmartSpend"
						/>
					</div>
				) : error && !summary ? (
					<div className="my-auto w-full min-w-0">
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
					<div key={pathname} className="ss-page-enter my-auto w-full min-w-0">
						{typeof children === "function" ? children({ openQuickExpense }) : children}
					</div>
				)}
			</main>

			<DesktopBottomDock />

			<QuickExpenseSheet
				open={dialogOpen}
				onClose={() => setDialogOpen(false)}
				initialText={dialogInitialText}
				initialDraft={dialogInitialDraft}
				editingExpense={editingExpense}
				presentation="modal"
			/>
		</div>
	);
}

export function DesktopAppShell({ children }: DesktopAppShellProps) {
	return (
		<FinanceProvider>
			<DesktopAppShellInner>{children}</DesktopAppShellInner>
		</FinanceProvider>
	);
}
