"use client";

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
import { GlassButton, GlassLayer } from "@/components/liquid-glass";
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
	const pathname = usePathname();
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
		<div className="min-h-dvh w-full min-w-0 text-[var(--text)]">
			<header
				data-glass-host=""
				className="sticky top-0 z-30 border-b border-black/8 bg-white/75 backdrop-blur-md dark:border-white/12 dark:bg-neutral-900/70"
			>
				<GlassLayer material="clear" tint={0.76} blur={8} live swell={false} />
				<div className="flex h-14 items-center justify-between gap-2 px-4">
					<Link href="/home" aria-label="SmartSpend Home" className="ss-focus rounded-full">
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
							className={`!h-10 !w-10 !px-0 ${
								onSettings ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
							}`}
						>
							<Link
								href={onSettings ? "/home" : "/settings"}
								aria-label={onSettings ? "Back to Home" : "Account"}
							>
								<FontAwesomeIcon icon={faUser} />
							</Link>
						</GlassButton>
					</div>
				</div>
			</header>

			<main className="ss-main-mobile-clearance w-full min-w-0 px-4 pt-4">
				{unauthorized ? (
					<div className="py-12 text-center">
						<p className="text-xs text-[var(--text-muted)]">Redirecting to sign in...</p>
						<GlassButton
							asChild
							material="tinted"
							size="sm"
							className="font-primary mt-3 bg-[var(--accent)] text-[var(--accent-fg)]"
						>
							<Link href="/auth">Sign In</Link>
						</GlassButton>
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
