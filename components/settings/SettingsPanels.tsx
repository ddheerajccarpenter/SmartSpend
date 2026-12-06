"use client";

import {
	faBell,
	faDownload,
	faKey,
	faRightFromBracket,
	faShieldHalved,
	faSliders,
	faTrash,
	faUser,
	faWandMagicSparkles,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { Modal } from "@/components/ui/Modal";
import { ErrorState, StatusPill } from "@/components/ui/States";
import { useFinance } from "@/lib/finance/client-context";
import { DEFAULT_TIMEZONE } from "@/lib/finance/dates";
import {
	CURATED_TIMEZONES,
	DATE_FORMATS,
	DISPLAY_CURRENCIES,
	LANGUAGE_OPTIONS,
	NUMBER_FORMATS,
	REDUCED_MOTION_OPTIONS,
	WEEK_STARTS,
	type DateFormatOption,
	type DisplayCurrency,
	type LanguageOption,
	type NumberFormatOption,
	type ReducedMotionOption,
	type WeekStartOption,
} from "@/lib/finance/preferences";

type AccountMeta = {
	email: string | null;
	createdAt: string | null;
	providers: string[];
	emailConfirmed: boolean;
};

function ToggleRow({
	label,
	description,
	checked,
	disabled,
	onChange,
}: {
	label: string;
	description?: string;
	checked: boolean;
	disabled?: boolean;
	onChange: (next: boolean) => void;
}) {
	const id = useId();
	return (
		<div className="flex items-start justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
			<label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
				<span className="font-primary block text-xs font-semibold text-[var(--text)]">{label}</span>
				{description ? (
					<span className="mt-0.5 block text-[11px] leading-snug text-[var(--text-muted)]">
						{description}
					</span>
				) : null}
			</label>
			<input
				id={id}
				type="checkbox"
				checked={checked}
				disabled={disabled}
				onChange={(e) => onChange(e.target.checked)}
				className="ss-focus mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--accent)]"
			/>
		</div>
	);
}

export function SettingsWorkspace({ twoColumn = false }: { twoColumn?: boolean }) {
	const router = useRouter();
	const { summary, preferences, updateProfile, updatePreferences, signOut } = useFinance();

	const [accountMeta, setAccountMeta] = useState<AccountMeta | null>(null);
	const [displayName, setDisplayName] = useState("");
	const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
	const initUserRef = useRef<string>("");

	const [profileBusy, setProfileBusy] = useState(false);
	const [profileMsg, setProfileMsg] = useState<string | null>(null);
	const [profileErr, setProfileErr] = useState<string | null>(null);

	const [emailOpen, setEmailOpen] = useState(false);
	const [newEmail, setNewEmail] = useState("");
	const [emailPassword, setEmailPassword] = useState("");
	const [emailBusy, setEmailBusy] = useState(false);
	const [emailMsg, setEmailMsg] = useState<string | null>(null);
	const [emailErr, setEmailErr] = useState<string | null>(null);

	const [currentPassword, setCurrentPassword] = useState("");
	const [newPassword, setNewPassword] = useState("");
	const [pwBusy, setPwBusy] = useState(false);
	const [pwMsg, setPwMsg] = useState<string | null>(null);
	const [pwErr, setPwErr] = useState<string | null>(null);

	const [sessionBusy, setSessionBusy] = useState(false);
	const [sessionMsg, setSessionMsg] = useState<string | null>(null);
	const [sessionErr, setSessionErr] = useState<string | null>(null);

	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deleteConfirm, setDeleteConfirm] = useState("");
	const [deletePassword, setDeletePassword] = useState("");
	const [deleteBusy, setDeleteBusy] = useState(false);
	const [deleteErr, setDeleteErr] = useState<string | null>(null);

	const [prefBusy, setPrefBusy] = useState(false);
	const [prefMsg, setPrefMsg] = useState<string | null>(null);
	const [prefErr, setPrefErr] = useState<string | null>(null);

	const [notifPerm, setNotifPerm] = useState<string>("default");
	const [dataMsg, setDataMsg] = useState<string | null>(null);
	const [dataErr, setDataErr] = useState<string | null>(null);
	const [dataBusy, setDataBusy] = useState(false);

	const langId = useId();
	const aiLangId = useId();
	const currencyId = useId();
	const tzId = useId();
	const dateFmtId = useId();
	const numFmtId = useId();
	const weekStartId = useId();
	const motionId = useId();

	useEffect(() => {
		if (!summary?.profile?.id) return;
		if (initUserRef.current !== summary.profile.id) {
			initUserRef.current = summary.profile.id;
			setDisplayName(summary.profile.display_name);
			setTimezone(summary.profile.timezone || DEFAULT_TIMEZONE);
		}
	}, [summary?.profile]);

	useEffect(() => {
		if (typeof Notification !== "undefined") {
			setNotifPerm(Notification.permission);
		}
		let cancelled = false;
		void fetch("/api/preferences", { method: "GET", cache: "no-store" })
			.then((r) => (r.ok ? r.json() : null))
			.then((raw) => {
				const data = raw as { account?: AccountMeta } | null;
				if (!cancelled && data?.account) {
					setAccountMeta(data.account);
				}
			})
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, []);

	const hasEmailProvider = accountMeta?.providers.includes("email") ?? true;

	const savePrefPatch = useCallback(
		async (patch: Parameters<typeof updatePreferences>[0]) => {
			setPrefErr(null);
			setPrefMsg(null);
			setPrefBusy(true);
			try {
				await updatePreferences(patch);
				setPrefMsg("Preferences saved.");
			} catch (err) {
				setPrefErr(err instanceof Error ? err.message : "Unable to save preferences.");
			} finally {
				setPrefBusy(false);
			}
		},
		[updatePreferences],
	);

	const handleProfileSave = async () => {
		setProfileErr(null);
		setProfileMsg(null);
		setProfileBusy(true);
		try {
			await updateProfile({ displayName: displayName.trim(), timezone });
			setProfileMsg("Profile saved.");
		} catch (err) {
			setProfileErr(err instanceof Error ? err.message : "Unable to update profile.");
		} finally {
			setProfileBusy(false);
		}
	};

	const handlePasswordChange = async () => {
		setPwErr(null);
		setPwMsg(null);
		setPwBusy(true);
		try {
			const res = await fetch("/api/account/password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ currentPassword, newPassword }),
			});
			const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
			if (!res.ok) throw new Error(payload.error || "Unable to change password.");
			setCurrentPassword("");
			setNewPassword("");
			setPwMsg(payload.message || "Password updated.");
		} catch (err) {
			setPwErr(err instanceof Error ? err.message : "Unable to change password.");
		} finally {
			setPwBusy(false);
		}
	};

	const handleEmailChange = async () => {
		setEmailErr(null);
		setEmailMsg(null);
		setEmailBusy(true);
		try {
			const res = await fetch("/api/account/email", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ newEmail, currentPassword: emailPassword || undefined }),
			});
			const payload = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
			if (!res.ok) throw new Error(payload.error || "Unable to update email.");
			setEmailMsg(payload.message || "Verification link sent.");
			setEmailPassword("");
		} catch (err) {
			setEmailErr(err instanceof Error ? err.message : "Unable to update email.");
		} finally {
			setEmailBusy(false);
		}
	};

	const handleSessionAction = async (scope: "local" | "others" | "global") => {
		setSessionErr(null);
		setSessionMsg(null);
		setSessionBusy(true);
		try {
			if (scope === "local") {
				await signOut();
				router.replace("/auth");
				router.refresh();
				return;
			}
			const res = await fetch("/api/account/sessions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ scope }),
			});
			const payload = (await res.json().catch(() => ({}))) as {
				error?: string;
				message?: string;
				signedOutCurrent?: boolean;
			};
			if (!res.ok) throw new Error(payload.error || "Unable to manage sessions.");
			if (payload.signedOutCurrent) {
				await signOut();
				router.replace("/auth");
				router.refresh();
				return;
			}
			setSessionMsg(payload.message || "Sessions updated.");
		} catch (err) {
			setSessionErr(err instanceof Error ? err.message : "Unable to update sessions.");
		} finally {
			setSessionBusy(false);
		}
	};

	const handleDeleteAccount = async () => {
		setDeleteErr(null);
		setDeleteBusy(true);
		try {
			const res = await fetch("/api/account/delete", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					confirmText: deleteConfirm.trim(),
					currentPassword: deletePassword || undefined,
				}),
			});
			const payload = (await res.json().catch(() => ({}))) as { error?: string };
			if (!res.ok) throw new Error(payload.error || "Unable to delete account.");
			await signOut().catch(() => undefined);
			router.replace("/auth");
			router.refresh();
		} catch (err) {
			setDeleteErr(err instanceof Error ? err.message : "Unable to delete account.");
		} finally {
			setDeleteBusy(false);
		}
	};

	const handleExportDownload = async (format: "csv" | "json") => {
		setDataErr(null);
		setDataMsg(null);
		setDataBusy(true);
		try {
			const res = await fetch(`/api/export?format=${format}`, { method: "GET", cache: "no-store" });
			if (!res.ok) {
				const err = (await res.json().catch(() => ({}))) as { error?: string };
				throw new Error(err.error || "Export failed.");
			}
			const blob = await res.blob();
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = `smartspend-export-${new Date().toISOString().slice(0, 10)}.${format}`;
			document.body.appendChild(a);
			a.click();
			a.remove();
			URL.revokeObjectURL(url);
			setDataMsg(`Downloaded ${format.toUpperCase()} archive.`);
		} catch (err) {
			setDataErr(err instanceof Error ? err.message : "Unable to export data.");
		} finally {
			setDataBusy(false);
		}
	};

	const handleClearAiHistory = async () => {
		setDataErr(null);
		setDataMsg(null);
		setDataBusy(true);
		try {
			const res = await fetch("/api/ai/insights", { method: "DELETE" });
			if (!res.ok) throw new Error("Unable to clear AI conversation history.");
			setDataMsg("AI conversation history cleared.");
		} catch (err) {
			setDataErr(err instanceof Error ? err.message : "Unable to clear AI history.");
		} finally {
			setDataBusy(false);
		}
	};

	const closeEmailModal = useCallback(() => {
		if (!emailBusy) setEmailOpen(false);
	}, [emailBusy]);

	const closeDeleteModal = useCallback(() => {
		if (!deleteBusy) setDeleteOpen(false);
	}, [deleteBusy]);

	const profileCard = (
		<section className="ss-surface rounded-3xl p-4 sm:p-6">
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
				<div className="flex items-center gap-2.5">
					<FontAwesomeIcon icon={faUser} className="text-xs text-[var(--text-muted)]" />
					<div className="min-w-0">
						<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
							Profile & Identity
						</h2>
						<p className="truncate text-xs text-[var(--text-muted)]">
							{accountMeta?.email ?? summary?.email ?? "Authenticated user"}
						</p>
					</div>
				</div>
				<div className="flex flex-wrap items-center gap-1.5">
					{(accountMeta?.providers ?? ["email"]).map((p) => (
						<StatusPill key={p}>{p}</StatusPill>
					))}
				</div>
			</div>

			<form
				onSubmit={(e) => {
					e.preventDefault();
					void handleProfileSave();
				}}
				className="mt-4 flex flex-col gap-3"
			>
				<TextField
					label="Display name"
					value={displayName}
					disabled={profileBusy}
					onChange={(e) => setDisplayName(e.target.value)}
					placeholder="Your name"
					maxLength={100}
				/>
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div className="flex flex-col gap-1.5">
						<label
							htmlFor={langId}
							className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
						>
							Preferred language
						</label>
						<select
							id={langId}
							value={preferences.preferredLanguage}
							disabled={prefBusy}
							onChange={(e) =>
								void savePrefPatch({ preferredLanguage: e.target.value as LanguageOption })
							}
							className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
						>
							{LANGUAGE_OPTIONS.map((opt) => (
								<option key={opt} value={opt}>
									{opt === "en" ? "English" : opt === "hi" ? "Hindi" : "Hinglish"}
								</option>
							))}
						</select>
					</div>
					<div className="flex flex-col justify-end rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
						<span className="font-primary text-[10px] font-semibold uppercase text-[var(--text-muted)]">
							Member since
						</span>
						<span className="tabular-nums mt-0.5 font-medium text-[var(--text)]">
							{accountMeta?.createdAt
								? accountMeta.createdAt.slice(0, 10)
								: (summary?.profile.created_at?.slice(0, 10) ?? "Active")}
						</span>
					</div>
				</div>
				{profileErr ? <ErrorState title="Update failed" description={profileErr} /> : null}
				{profileMsg ? <p className="text-xs text-[var(--positive)]">{profileMsg}</p> : null}
				<div className="flex flex-wrap items-center gap-2 pt-1">
					<PrimaryButton type="submit" size="sm" disabled={profileBusy}>
						{profileBusy ? "Saving..." : "Save profile"}
					</PrimaryButton>
					<SecondaryButton
						size="sm"
						onClick={() => {
							setNewEmail("");
							setEmailPassword("");
							setEmailErr(null);
							setEmailMsg(null);
							setEmailOpen(true);
						}}
					>
						Change email
					</SecondaryButton>
				</div>
			</form>
		</section>
	);

	const appearanceCard = (
		<section className="ss-surface rounded-3xl p-4 sm:p-6">
			<div className="mb-3 flex items-center justify-between gap-2">
				<div>
					<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
						Appearance & Motion
					</h2>
					<p className="mt-0.5 text-xs text-[var(--text-muted)]">Light, Dark, or System mode.</p>
				</div>
				<StatusPill tone="positive">Active</StatusPill>
			</div>
			<ThemeToggle variant="segmented" />
			<div className="mt-3 flex flex-col gap-1.5">
				<label
					htmlFor={motionId}
					className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
				>
					Animation motion
				</label>
				<select
					id={motionId}
					value={preferences.reducedMotionOverride}
					disabled={prefBusy}
					onChange={(e) =>
						void savePrefPatch({
							reducedMotionOverride: e.target.value as ReducedMotionOption,
						})
					}
					className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
				>
					{REDUCED_MOTION_OPTIONS.map((opt) => (
						<option key={opt} value={opt}>
							{opt === "system"
								? "Follow system reduced motion"
								: opt === "reduce"
									? "Always reduce motion"
									: "Full micro-interactions"}
						</option>
					))}
				</select>
			</div>
		</section>
	);

	const regionalCard = (
		<section className="ss-surface rounded-3xl p-4 sm:p-6">
			<div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
				<div className="flex items-center gap-2">
					<FontAwesomeIcon icon={faSliders} className="text-xs text-[var(--text-muted)]" />
					<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
						Currency & Regional
					</h2>
				</div>
				<StatusPill>{preferences.displayCurrency}</StatusPill>
			</div>
			<div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor={currencyId}
						className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
					>
						Display currency
					</label>
					<select
						id={currencyId}
						value={preferences.displayCurrency}
						disabled={prefBusy}
						onChange={(e) =>
							void savePrefPatch({ displayCurrency: e.target.value as DisplayCurrency })
						}
						className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
					>
						{DISPLAY_CURRENCIES.map((c) => (
							<option key={c} value={c}>
								{c}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor={tzId}
						className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
					>
						Timezone
					</label>
					<select
						id={tzId}
						value={
							CURATED_TIMEZONES.includes(timezone as (typeof CURATED_TIMEZONES)[number])
								? timezone
								: DEFAULT_TIMEZONE
						}
						disabled={prefBusy}
						onChange={(e) => {
							const nextTz = e.target.value;
							setTimezone(nextTz);
							void savePrefPatch({ timezone: nextTz });
						}}
						className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
					>
						{CURATED_TIMEZONES.map((tz) => (
							<option key={tz} value={tz}>
								{tz}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor={dateFmtId}
						className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
					>
						Date format
					</label>
					<select
						id={dateFmtId}
						value={preferences.dateFormat}
						disabled={prefBusy}
						onChange={(e) => void savePrefPatch({ dateFormat: e.target.value as DateFormatOption })}
						className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
					>
						{DATE_FORMATS.map((fmt) => (
							<option key={fmt} value={fmt}>
								{fmt}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-col gap-1.5">
					<label
						htmlFor={numFmtId}
						className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
					>
						Number format
					</label>
					<select
						id={numFmtId}
						value={preferences.numberFormat}
						disabled={prefBusy}
						onChange={(e) =>
							void savePrefPatch({ numberFormat: e.target.value as NumberFormatOption })
						}
						className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
					>
						{NUMBER_FORMATS.map((fmt) => (
							<option key={fmt} value={fmt}>
								{fmt === "indian" ? "1,00,000 (Indian)" : "100,000 (International)"}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-col gap-1.5 sm:col-span-2">
					<label
						htmlFor={weekStartId}
						className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
					>
						First day of week
					</label>
					<select
						id={weekStartId}
						value={preferences.weekStart}
						disabled={prefBusy}
						onChange={(e) => void savePrefPatch({ weekStart: e.target.value as WeekStartOption })}
						className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
					>
						{WEEK_STARTS.map((day) => (
							<option key={day} value={day}>
								{day === "monday" ? "Monday (Standard)" : "Sunday"}
							</option>
						))}
					</select>
				</div>
			</div>
			<p className="mt-3 text-[11px] leading-relaxed text-[var(--text-muted)]">
				Ledger precision stays stored in exact minor units (INR paise). Changing display currency
				updates defaults without altering or falsely converting historical ledger records.
			</p>
			{prefErr ? (
				<div className="mt-2">
					<ErrorState title="Preferences error" description={prefErr} />
				</div>
			) : null}
			{prefMsg ? <p className="mt-2 text-xs text-[var(--positive)]">{prefMsg}</p> : null}
		</section>
	);

	const aiAndAlertsCard = (
		<section className="ss-surface rounded-3xl p-4 sm:p-6">
			<div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
				<div className="flex items-center gap-2">
					<FontAwesomeIcon
						icon={faWandMagicSparkles}
						className="text-xs text-[var(--text-muted)]"
					/>
					<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
						AI & Notification Preferences
					</h2>
				</div>
				<StatusPill>{preferences.quietMode ? "Quiet" : "Active"}</StatusPill>
			</div>

			<div className="mt-4 flex flex-col gap-2.5">
				<ToggleRow
					label="Dashboard AI greeting"
					description="Show daily real-data greeting when opening Home."
					checked={preferences.aiGreetingEnabled}
					disabled={prefBusy}
					onChange={(v) =>
						void savePrefPatch({
							aiGreetingEnabled: v,
							quietMode: v ? false : preferences.quietMode,
						})
					}
				/>
				<ToggleRow
					label="Spoken greeting"
					description="Speak greeting when browser policies allow audio."
					checked={preferences.spokenGreetingEnabled}
					disabled={prefBusy || !preferences.aiGreetingEnabled || preferences.quietMode}
					onChange={(v) => void savePrefPatch({ spokenGreetingEnabled: v })}
				/>
				<ToggleRow
					label="Quiet mode"
					description="Silence greetings and spoken audio without disabling AI entry."
					checked={preferences.quietMode}
					disabled={prefBusy}
					onChange={(v) => void savePrefPatch({ quietMode: v })}
				/>
				<ToggleRow
					label="Auto-save unambiguous AI entries"
					description="Immediately persist clear single/multi expenses; prompt on ambiguous text."
					checked={preferences.autoAddHighConfidence}
					disabled={prefBusy}
					onChange={(v) => void savePrefPatch({ autoAddHighConfidence: v })}
				/>
				<ToggleRow
					label="Retain Ask SmartSpend chat history"
					description="Save your AI questions across navigation in your private user store."
					checked={preferences.aiHistoryRetention}
					disabled={prefBusy}
					onChange={(v) => void savePrefPatch({ aiHistoryRetention: v })}
				/>
				<ToggleRow
					label="Bill reminders & weekly summaries"
					description="Show upcoming commitment alerts and weekly snapshot reminders."
					checked={preferences.billRemindersEnabled && preferences.weeklySummaryEnabled}
					disabled={prefBusy}
					onChange={(v) => void savePrefPatch({ billRemindersEnabled: v, weeklySummaryEnabled: v })}
				/>
				<div className="flex flex-col gap-1.5 pt-1">
					<label
						htmlFor={aiLangId}
						className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
					>
						AI response language
					</label>
					<select
						id={aiLangId}
						value={preferences.aiResponseLanguage}
						disabled={prefBusy}
						onChange={(e) =>
							void savePrefPatch({ aiResponseLanguage: e.target.value as LanguageOption })
						}
						className="ss-focus min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--text)]"
					>
						{LANGUAGE_OPTIONS.map((opt) => (
							<option key={opt} value={opt}>
								{opt === "en" ? "English" : opt === "hi" ? "Hindi" : "Hinglish"}
							</option>
						))}
					</select>
				</div>
				<div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 text-xs">
					<div className="flex items-center gap-2">
						<FontAwesomeIcon icon={faBell} className="text-[var(--text-muted)]" />
						<span className="text-[var(--text-muted)]">Browser notifications: {notifPerm}</span>
					</div>
					{typeof Notification !== "undefined" && notifPerm !== "granted" ? (
						<SecondaryButton
							size="sm"
							onClick={() => {
								void Notification.requestPermission()
									.then((res) => setNotifPerm(res))
									.catch(() => undefined);
							}}
						>
							Enable
						</SecondaryButton>
					) : null}
				</div>
			</div>
		</section>
	);

	const securityCard = (
		<section className="ss-surface rounded-3xl p-4 sm:p-6">
			<div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
				<FontAwesomeIcon icon={faKey} className="text-xs text-[var(--text-muted)]" />
				<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
					Security & Sessions
				</h2>
			</div>

			<form
				onSubmit={(e) => {
					e.preventDefault();
					void handlePasswordChange();
				}}
				className="mt-4 flex flex-col gap-3"
			>
				{hasEmailProvider ? (
					<TextField
						label="Current password"
						type="password"
						autoComplete="current-password"
						value={currentPassword}
						disabled={pwBusy}
						onChange={(e) => setCurrentPassword(e.target.value)}
						placeholder="Required to verify identity"
					/>
				) : null}
				<TextField
					label="New password"
					type="password"
					autoComplete="new-password"
					value={newPassword}
					disabled={pwBusy}
					onChange={(e) => setNewPassword(e.target.value)}
					placeholder="Minimum 8 characters"
				/>
				{pwErr ? <ErrorState title="Password update failed" description={pwErr} /> : null}
				{pwMsg ? <p className="text-xs text-[var(--positive)]">{pwMsg}</p> : null}
				<div>
					<PrimaryButton type="submit" size="sm" disabled={pwBusy || newPassword.length < 8}>
						{pwBusy ? "Updating..." : "Change password"}
					</PrimaryButton>
				</div>
			</form>

			<div className="mt-4 border-t border-[var(--border)] pt-4">
				<p className="font-primary text-xs font-semibold uppercase text-[var(--text)]">
					Session management
				</p>
				{sessionErr ? (
					<div className="mt-2">
						<ErrorState title="Session action failed" description={sessionErr} />
					</div>
				) : null}
				{sessionMsg ? <p className="mt-2 text-xs text-[var(--positive)]">{sessionMsg}</p> : null}
				<div className="mt-3 flex flex-wrap gap-2">
					<SecondaryButton
						size="sm"
						disabled={sessionBusy}
						onClick={() => void handleSessionAction("others")}
					>
						Sign out other devices
					</SecondaryButton>
					<SecondaryButton
						size="sm"
						disabled={sessionBusy}
						onClick={() => void handleSessionAction("local")}
					>
						<FontAwesomeIcon icon={faRightFromBracket} className="text-xs" />
						<span>Sign out</span>
					</SecondaryButton>
					<SecondaryButton
						size="sm"
						disabled={sessionBusy}
						onClick={() => void handleSessionAction("global")}
					>
						Sign out everywhere
					</SecondaryButton>
				</div>
			</div>
		</section>
	);

	const privacyCard = (
		<section className="ss-surface rounded-3xl p-4 sm:p-6">
			<div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
				<FontAwesomeIcon icon={faShieldHalved} className="text-xs text-[var(--text-muted)]" />
				<h2 className="font-primary text-xs font-bold uppercase text-[var(--text)]">
					Privacy & Data Management
				</h2>
			</div>
			<p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
				All records are strictly isolated to your authenticated user ID via Supabase Row-Level
				Security. Gemini receives only minimal text/audio or aggregated monthly totals needed to
				answer your request.
			</p>
			{dataErr ? (
				<div className="mt-3">
					<ErrorState title="Data action failed" description={dataErr} />
				</div>
			) : null}
			{dataMsg ? <p className="mt-2 text-xs text-[var(--positive)]">{dataMsg}</p> : null}

			<div className="mt-4 flex flex-wrap gap-2">
				<SecondaryButton
					size="sm"
					disabled={dataBusy}
					onClick={() => void handleExportDownload("csv")}
				>
					<FontAwesomeIcon icon={faDownload} className="text-xs" />
					<span>Export CSV</span>
				</SecondaryButton>
				<SecondaryButton
					size="sm"
					disabled={dataBusy}
					onClick={() => void handleExportDownload("json")}
				>
					<FontAwesomeIcon icon={faDownload} className="text-xs" />
					<span>Export JSON</span>
				</SecondaryButton>
				<SecondaryButton size="sm" disabled={dataBusy} onClick={() => void handleClearAiHistory()}>
					Clear AI history
				</SecondaryButton>
			</div>

			<div className="mt-4 border-t border-[var(--border)] pt-4">
				<button
					type="button"
					onClick={() => {
						setDeleteConfirm("");
						setDeletePassword("");
						setDeleteErr(null);
						setDeleteOpen(true);
					}}
					className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--danger)] px-4 text-xs font-semibold text-[var(--danger)] hover:bg-[var(--danger-soft)]"
				>
					<FontAwesomeIcon icon={faTrash} className="text-xs" />
					<span>Delete account</span>
				</button>
			</div>
		</section>
	);

	return (
		<>
			{twoColumn ? (
				<div className="grid grid-cols-12 items-start gap-6">
					<div className="col-span-7 flex flex-col gap-5">
						{profileCard}
						{regionalCard}
						{securityCard}
					</div>
					<div className="col-span-5 flex flex-col gap-5">
						{appearanceCard}
						{aiAndAlertsCard}
						{privacyCard}
					</div>
				</div>
			) : (
				<div className="flex flex-col gap-4">
					{profileCard}
					{appearanceCard}
					{regionalCard}
					{aiAndAlertsCard}
					{securityCard}
					{privacyCard}
				</div>
			)}

			<Modal
				open={emailOpen}
				onClose={closeEmailModal}
				title="Change email address"
				description="Supabase sends verification links before activating your new email."
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void handleEmailChange();
					}}
					className="flex flex-col gap-3"
				>
					<TextField
						label="New email address"
						type="email"
						value={newEmail}
						disabled={emailBusy}
						onChange={(e) => setNewEmail(e.target.value)}
						placeholder="you@domain.com"
					/>
					{hasEmailProvider ? (
						<TextField
							label="Current password"
							type="password"
							value={emailPassword}
							disabled={emailBusy}
							onChange={(e) => setEmailPassword(e.target.value)}
							placeholder="Verify your password"
						/>
					) : null}
					{emailErr ? <ErrorState title="Email change failed" description={emailErr} /> : null}
					{emailMsg ? <p className="text-xs text-[var(--positive)]">{emailMsg}</p> : null}
					<div className="flex justify-end gap-2 pt-2">
						<SecondaryButton size="sm" onClick={closeEmailModal} disabled={emailBusy}>
							Close
						</SecondaryButton>
						<PrimaryButton type="submit" size="sm" disabled={emailBusy || !newEmail.trim()}>
							{emailBusy ? "Sending..." : "Send verification"}
						</PrimaryButton>
					</div>
				</form>
			</Modal>

			<Modal
				open={deleteOpen}
				onClose={closeDeleteModal}
				title="Delete SmartSpend account"
				description="Permanently deletes your profile, expenses, budgets, commitments, and AI history. This cannot be undone."
			>
				<form
					onSubmit={(e) => {
						e.preventDefault();
						void handleDeleteAccount();
					}}
					className="flex flex-col gap-3"
				>
					<TextField
						label='Type "DELETE" to confirm'
						value={deleteConfirm}
						disabled={deleteBusy}
						onChange={(e) => setDeleteConfirm(e.target.value)}
						placeholder="DELETE"
					/>
					{hasEmailProvider ? (
						<TextField
							label="Current password"
							type="password"
							value={deletePassword}
							disabled={deleteBusy}
							onChange={(e) => setDeletePassword(e.target.value)}
							placeholder="Confirm with password"
						/>
					) : null}
					{deleteErr ? <ErrorState title="Deletion blocked" description={deleteErr} /> : null}
					<div className="flex justify-end gap-2 pt-2">
						<SecondaryButton size="sm" onClick={closeDeleteModal} disabled={deleteBusy}>
							Cancel
						</SecondaryButton>
						<PrimaryButton
							type="submit"
							size="sm"
							disabled={deleteBusy || deleteConfirm.trim() !== "DELETE"}
						>
							{deleteBusy ? "Deleting..." : "Confirm delete"}
						</PrimaryButton>
					</div>
				</form>
			</Modal>
		</>
	);
}
