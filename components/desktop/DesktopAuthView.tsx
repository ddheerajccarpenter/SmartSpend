"use client";

import {
	faArrowLeft,
	faEnvelope,
	faEye,
	faEyeSlash,
	faLock,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useId, useState } from "react";
import { DesktopPublicHeader } from "@/components/desktop/DesktopPublicView";
import { GlassCard } from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { ErrorState } from "@/components/ui/States";
import { useSupabaseAuthActions } from "@/lib/supabase/use-auth-actions";

type DesktopAuthMode = "choose" | "email" | "email-password";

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
		<div className="flex min-h-dvh flex-col text-[var(--text)]">
			<DesktopPublicHeader activeRoute="/auth" />

			<main className="ss-page-enter mx-auto flex w-full max-w-md flex-1 flex-col items-center px-6 py-12 sm:py-16">
				<GlassCard className="my-auto w-full rounded-[34px] p-7 sm:p-8">
					<div className="border-b border-[var(--border)] pb-4">
						<h1 className="font-display text-2xl font-bold text-[var(--text)]">
							Sign in to SmartSpend
						</h1>
						<p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
							Sign in or create an account to manage your monthly budget and daily expenses.
						</p>
					</div>

					{!configured ? (
						<div className="ss-surface-secondary mt-4 rounded-2xl p-3.5 text-xs text-[var(--text-muted)]">
							Sign-in is temporarily unavailable.
						</div>
					) : null}

					{authError ? (
						<div className="mt-4">
							<ErrorState title="Could not sign in" description={authError} />
						</div>
					) : null}

					{infoMessage ? (
						<div className="ss-surface-secondary mt-4 rounded-2xl p-3.5 text-xs text-[var(--text)]">
							{infoMessage}
						</div>
					) : null}

					{mode === "choose" ? (
						<div key="choose" className="ss-row-enter mt-6 flex flex-col gap-3">
							<PrimaryButton
								fullWidth
								disabled={busy || !configured}
								onClick={() => signInWithGoogle()}
							>
								<span>{busy ? "Redirecting..." : "Continue with Google"}</span>
							</PrimaryButton>

							<SecondaryButton
								fullWidth
								disabled={busy || !configured}
								onClick={() => {
									clearMessages();
									setMode("email");
								}}
							>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Continue with email</span>
							</SecondaryButton>
						</div>
					) : null}

					{mode === "email" ? (
						<form
							key="email"
							onSubmit={(event) => {
								event.preventDefault();
								handleEmailContinue();
							}}
							className="ss-row-enter mt-6 flex flex-col gap-4"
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
									Continue with email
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
							key="email-password"
							onSubmit={(event) => {
								event.preventDefault();
								void submitEmailAuth(emailIntent, email, password);
							}}
							className="ss-row-enter mt-6 flex flex-col gap-4"
						>
							<div className="flex flex-wrap items-center justify-between gap-2">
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
									<span className="[overflow-wrap:anywhere] text-xs font-medium text-[var(--text)]">
										{email}
									</span>
								</div>
								<SecondaryButton
									size="sm"
									type="button"
									onClick={() =>
										setEmailIntent((prev) => (prev === "signin" ? "signup" : "signin"))
									}
									className="!px-3 !text-xs shrink-0 text-xs font-semibold text-[var(--text)] underline underline-offset-4"
								>
									{emailIntent === "signin" ? "Create new account" : "Sign in instead"}
								</SecondaryButton>
							</div>
							<div className="flex flex-col gap-1.5">
								<label
									htmlFor={passwordId}
									className="font-primary text-sm font-semibold text-[var(--text)]"
								>
									Password
								</label>
								<GlassInput
									id={passwordId}
									size="lg"
									clearable={false}
									type={showPassword ? "text" : "password"}
									autoComplete={emailIntent === "signin" ? "current-password" : "new-password"}
									placeholder="Enter password"
									value={password}
									onChange={(event) => setPassword(event.target.value)}
									start={<FontAwesomeIcon icon={faLock} aria-hidden="true" className="text-xs" />}
									end={
										<button
											type="button"
											aria-label={showPassword ? "Hide password" : "Show password"}
											onClick={() => setShowPassword((prev) => !prev)}
											className="ss-glass-detail ss-focus inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text)]"
										>
											<FontAwesomeIcon
												icon={showPassword ? faEyeSlash : faEye}
												className="text-xs"
											/>
										</button>
									}
									className="w-full"
								/>
							</div>
							<PrimaryButton type="submit" fullWidth disabled={busy || !configured}>
								{busy ? "Please wait..." : emailIntent === "signin" ? "Sign in" : "Create account"}
							</PrimaryButton>
							{emailIntent === "signin" ? (
								<SecondaryButton
									size="sm"
									type="button"
									disabled={busy}
									onClick={() => void sendPasswordReset(email)}
									className="!px-3 !text-xs min-h-11 text-center text-sm text-[var(--text-muted)] hover:text-[var(--text)]"
								>
									Forgot password?
								</SecondaryButton>
							) : null}
						</form>
					) : null}

					<div className="mt-6 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
						<span>Private personal ledger</span>
						<Link href="/" className="ss-focus font-primary font-semibold text-[var(--text)]">
							Back to Home
						</Link>
					</div>
				</GlassCard>
			</main>
		</div>
	);
}
