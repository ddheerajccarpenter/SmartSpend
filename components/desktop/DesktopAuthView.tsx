"use client";

import {
	faArrowLeft,
	faEnvelope,
	faEye,
	faEyeSlash,
	faLock,
	faPhone,
	faShieldHalved,
	faUser,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useId, useState } from "react";
import { useSupabaseAuthActions } from "@/lib/supabase/use-auth-actions";
import { DesktopPublicHeader } from "@/components/desktop/DesktopPublicView";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { ErrorState, StatusPill } from "@/components/ui/States";

type DesktopAuthMode = "choose" | "email" | "email-password" | "phone";

export function DesktopAuthView() {
	const {
		configured,
		busy,
		authError,
		infoMessage,
		clearMessages,
		signInWithGoogle,
		submitEmailAuth,
		sendPasswordReset,
	} = useSupabaseAuthActions();

	const [mode, setMode] = useState<DesktopAuthMode>("choose");
	const [emailIntent, setEmailIntent] = useState<"signin" | "signup">("signin");
	const [email, setEmail] = useState("");
	const [emailError, setEmailError] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);

	const passwordId = useId();

	const handleEmailContinue = () => {
		clearMessages();
		const trimmed = email.trim();
		if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
			setEmailError("Enter a valid email address.");
			return;
		}
		setEmailError("");
		setMode("email-password");
	};

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<DesktopPublicHeader activeRoute="/auth" />

			<main className="mx-auto grid max-w-5xl grid-cols-12 items-start gap-10 px-8 py-14">
				<section className="col-span-5 pt-2">
					{!configured ? <StatusPill tone="warning">Unconfigured</StatusPill> : null}
					<h1 className="font-display mt-3 text-4xl font-bold leading-tight text-[var(--text)]">
						Sign in to SmartSpend.
					</h1>
					<p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
						Sign in with Email and Password or Google OAuth to access your personal SmartSpend
						ledger.
					</p>

					<div className="ss-surface-secondary mt-6 rounded-2xl p-5">
						<div className="flex items-start gap-3">
							<FontAwesomeIcon
								icon={faShieldHalved}
								className="mt-0.5 text-sm text-[var(--text)]"
							/>
							<div className="text-xs leading-relaxed text-[var(--text-muted)]">
								<p className="font-primary font-semibold uppercase text-[var(--text)]">
									Private by default
								</p>
								<p className="mt-1">
									Every expense, budget, and commitment row is isolated to your authenticated
									account via Row Level Security.
								</p>
							</div>
						</div>
					</div>

					<div className="mt-6 flex items-center gap-4 text-xs">
						<Link href="/" className="ss-focus font-primary font-semibold text-[var(--text)]">
							Back to Home
						</Link>
					</div>
				</section>

				<section className="ss-surface col-span-7 rounded-3xl p-7">
					<div className="ss-divider-bottom flex items-center justify-between pb-4">
						<h2 className="font-display text-2xl font-bold text-[var(--text)]">Sign In / Up</h2>
						<span className="text-xs text-[var(--text-muted)]">Supabase Auth</span>
					</div>

					{authError ? (
						<div className="mt-4">
							<ErrorState title="Authentication error" description={authError} />
						</div>
					) : null}

					{infoMessage ? (
						<div className="ss-surface-secondary mt-4 rounded-2xl p-3.5 text-xs text-[var(--text)]">
							{infoMessage}
						</div>
					) : null}

					{mode === "choose" ? (
						<div className="mt-6 flex flex-col gap-3">
							<SecondaryButton
								fullWidth
								disabled={busy || !configured}
								onClick={() => {
									clearMessages();
									setMode("email");
								}}
							>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Continue with Email</span>
							</SecondaryButton>

							<SecondaryButton
								fullWidth
								onClick={() => {
									clearMessages();
									setMode("phone");
								}}
							>
								<FontAwesomeIcon icon={faPhone} className="text-xs" />
								<span>Continue with Phone</span>
								<span className="text-[10px] text-[var(--text-muted)]">(Future)</span>
							</SecondaryButton>

							<div className="ss-divider-top mt-2 pt-4">
								<PrimaryButton
									fullWidth
									disabled={busy || !configured}
									onClick={() => void signInWithGoogle()}
								>
									<FontAwesomeIcon icon={faUser} className="text-xs" />
									<span>{busy ? "Redirecting..." : "Continue with Google"}</span>
								</PrimaryButton>
							</div>
						</div>
					) : null}

					{mode === "email" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								handleEmailContinue();
							}}
							className="mt-6 flex flex-col gap-4"
						>
							<div className="flex items-center gap-2">
								<IconButton
									icon={faArrowLeft}
									label="Back to sign-in methods"
									size="sm"
									onClick={() => {
										setEmailError("");
										clearMessages();
										setMode("choose");
									}}
								/>
								<span className="font-primary text-xs font-semibold uppercase text-[var(--text-muted)]">
									Email sign-in
								</span>
							</div>
							<TextField
								label="Email address"
								type="email"
								autoComplete="email"
								placeholder="student@university.edu"
								value={email}
								errorText={emailError}
								onChange={(event) => setEmail(event.target.value)}
							/>
							<PrimaryButton type="submit" fullWidth disabled={busy}>
								Continue
							</PrimaryButton>
						</form>
					) : null}

					{mode === "email-password" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								void submitEmailAuth(emailIntent, email, password);
							}}
							className="mt-6 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex min-w-0 items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Edit email"
										size="sm"
										onClick={() => {
											clearMessages();
											setMode("email");
										}}
									/>
									<span className="truncate text-xs font-medium text-[var(--text)]">{email}</span>
								</div>
								<button
									type="button"
									onClick={() =>
										setEmailIntent((prev) => (prev === "signin" ? "signup" : "signin"))
									}
									className="ss-focus font-primary shrink-0 text-xs font-semibold text-[var(--text)] underline decoration-dashed underline-offset-4"
								>
									{emailIntent === "signin" ? "Create new account" : "Sign in instead"}
								</button>
							</div>
							<div className="flex flex-col gap-1.5">
								<label
									htmlFor={passwordId}
									className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
								>
									Password
								</label>
								<div className="flex min-h-11 items-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)]">
									<FontAwesomeIcon
										icon={faLock}
										aria-hidden="true"
										className="mr-2.5 text-xs text-[var(--text-muted)]"
									/>
									<input
										id={passwordId}
										type={showPassword ? "text" : "password"}
										autoComplete={emailIntent === "signin" ? "current-password" : "new-password"}
										placeholder="Enter password"
										value={password}
										onChange={(event) => setPassword(event.target.value)}
										className="w-full bg-transparent py-2 text-sm text-[var(--text)] outline-none"
									/>
									<IconButton
										icon={showPassword ? faEyeSlash : faEye}
										label={showPassword ? "Hide password" : "Show password"}
										variant="ghost"
										size="sm"
										onClick={() => setShowPassword((prev) => !prev)}
									/>
								</div>
							</div>
							<PrimaryButton type="submit" fullWidth disabled={busy || !configured}>
								{busy ? "Please wait..." : emailIntent === "signin" ? "Sign in" : "Create account"}
							</PrimaryButton>
							{emailIntent === "signin" ? (
								<button
									type="button"
									disabled={busy}
									onClick={() => void sendPasswordReset(email)}
									className="ss-focus font-primary text-center text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
								>
									Forgot password?
								</button>
							) : null}
						</form>
					) : null}

					{mode === "phone" ? (
						<div className="mt-6 flex flex-col gap-4">
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Back"
										size="sm"
										onClick={() => setMode("choose")}
									/>
									<span className="font-primary text-xs font-semibold uppercase text-[var(--text-muted)]">
										Phone sign-in
									</span>
								</div>
								<StatusPill>Unavailable</StatusPill>
							</div>
							<p className="text-xs leading-relaxed text-[var(--text-muted)]">
								Phone OTP authentication is scheduled for a future phase. Use Email or Google to
								sign in now.
							</p>
						</div>
					) : null}
				</section>
			</main>
		</div>
	);
}
