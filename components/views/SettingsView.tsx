"use client";

import {
	faRightFromBracket,
	faShieldHalved,
	faSliders,
	faUser,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AppShell } from "@/components/layout/AppShell";
import { SecondaryButton } from "@/components/ui/Buttons";
import { SectionHeader, StatusPill } from "@/components/ui/States";

export function SettingsView() {
	return (
		<AppShell>
			<div className="flex flex-col gap-6">
				<div className="ss-divider-bottom pb-4">
					<SectionHeader
						title="Settings"
						subtitle="Appearance works now; account and budget sync connect in Phase 2."
					/>
				</div>

				{/* Account */}
				<section className="ss-surface rounded-3xl p-5">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex items-center gap-3">
							<span
								aria-hidden="true"
								className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm text-[var(--text)]"
							>
								<FontAwesomeIcon icon={faUser} />
							</span>
							<div>
								<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
									Account
								</h2>
								<p className="mt-0.5 text-xs text-[var(--text-muted)]">
									Not signed in. Supabase Auth connects in Phase 2.
								</p>
							</div>
						</div>
						<Link
							href="/auth"
							className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-xs font-semibold text-[var(--text)]"
						>
							Open Sign In UI
						</Link>
					</div>
				</section>

				{/* Appearance (working in Phase 1) */}
				<section className="ss-surface rounded-3xl p-5">
					<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
						<div>
							<div className="flex items-center gap-2">
								<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
									Appearance
								</h2>
								<StatusPill tone="positive">Active</StatusPill>
							</div>
							<p className="mt-1 text-xs text-[var(--text-muted)]">
								Choose Light, Dark, or System theme. Saved locally in your browser.
							</p>
						</div>
						<ThemeToggle variant="segmented" />
					</div>
				</section>

				{/* Budget preferences */}
				<section className="ss-surface rounded-3xl p-5">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex items-center gap-3">
							<span
								aria-hidden="true"
								className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm text-[var(--text)]"
							>
								<FontAwesomeIcon icon={faSliders} />
							</span>
							<div>
								<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
									Budget preferences
								</h2>
								<p className="mt-0.5 text-xs text-[var(--text-muted)]">
									Currency formatting and monthly reset day save remotely in Phase 2.
								</p>
							</div>
						</div>
						<StatusPill>Awaiting Phase 2</StatusPill>
					</div>
				</section>

				{/* Privacy */}
				<section className="ss-surface rounded-3xl p-5">
					<div className="flex items-start gap-3">
						<span
							aria-hidden="true"
							className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-sm text-[var(--text)]"
						>
							<FontAwesomeIcon icon={faShieldHalved} />
						</span>
						<div>
							<h2 className="font-primary text-xs font-bold uppercase tracking-wide text-[var(--text)]">
								Privacy
							</h2>
							<p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
								No financial records or user profiles are transmitted or stored in Phase 1. Future
								data uses user-isolated Supabase Row-Level Security.
							</p>
						</div>
					</div>
				</section>

				{/* Sign out */}
				<section className="ss-divider-top flex flex-wrap items-center justify-between gap-3 pt-4">
					<p className="text-xs text-[var(--text-muted)]">
						Sign out activates once authentication sessions exist in Phase 2.
					</p>
					<SecondaryButton disabled>
						<FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
						<span>Sign out (Awaiting Phase 2)</span>
					</SecondaryButton>
				</section>
			</div>
		</AppShell>
	);
}
