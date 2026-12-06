"use client";

import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { faPlus, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState } from "react";
import { FinanceProvider, useFinance } from "@/lib/finance/client-context";
import type { ExpensePrefillDraft } from "@/lib/gemini/use-expense-ai";
import type { ExpenseRow } from "@/lib/supabase/types";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { QuickExpenseSheet } from "@/components/expense/QuickExpenseSheet";
import { ActiveNavigationPill } from "@/components/navigation/Navigation";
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
			<div className="pointer-events-auto relative grid w-full max-w-2xl grid-cols-5 rounded-full border border-[var(--border)] bg-[var(--surface)]/95 p-1.5 backdrop-blur-sm">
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
							className={`group ss-focus font-primary relative z-10 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold transition-all duration-150 active:scale-95 ${
								active
									? "text-[var(--accent-fg)]"
									: "text-[var(--text-muted)] hover:text-[var(--text)]"
							}`}
						>
							<FontAwesomeIcon
								icon={item.icon}
								className={`text-xs transition-transform duration-150 ${
									active ? "scale-110" : "group-hover:-translate-y-0.5"
								}`}
							/>
							<span>{item.label}</span>
						</Link>
					);
				})}
			</div>
		</nav>
	);
}

function DesktopAppShellInner({ children }: DesktopAppShellProps) {
	const pathname = usePathname();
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
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
				<div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-8">
					<Link href="/home" className="ss-focus rounded-full">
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
				{unauthorized ? (
					<div className="py-16 text-center">
						<p className="text-sm text-[var(--text-muted)]">Redirecting to sign in...</p>
						<Link
							href="/auth"
							className="ss-focus font-primary mt-4 inline-flex min-h-11 items-center rounded-full border border-[var(--accent)] bg-[var(--accent)] px-6 text-xs font-semibold text-[var(--accent-fg)]"
						>
							Sign In
						</Link>
					</div>
				) : loading && !summary ? (
					<LoadingSkeleton
						variant={skeletonVariantForPath(pathname)}
						rows={4}
						label="Loading SmartSpend"
					/>
				) : error && !summary ? (
					<ErrorState
						title="Unable to load data"
						description={error}
						action={
							<SecondaryButton size="sm" onClick={() => void refresh()}>
								Retry
							</SecondaryButton>
						}
					/>
				) : (
					<div key={pathname} className="ss-page-enter w-full min-w-0">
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
