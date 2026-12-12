"use client";

import {
	faArrowLeft,
	faEnvelope,
	faEye,
	faEyeSlash,
	faLock,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useId, useState } from "react";
import { GlassCard } from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import { MobilePublicHeader } from "@/components/mobile/MobilePublicView";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { ErrorState } from "@/components/ui/States";
import { useSupabaseAuthActions } from "@/lib/supabase/use-auth-actions";

type PhoneAuthStep = "choose" | "email" | "email-password";

export function MobileAuthView() {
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

	const [step, setStep] = useState<PhoneAuthStep>("choose");
	const [emailIntent, setEmailIntent] = useState<"signin" | "signup">("signin");
	const [email, setEmail] = useState("");
	const [emailError, setEmailError] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);

	const passwordId = useId();

	const handleEmailNext = () => {
		clearMessages();
		const trimmed = email.trim();
		if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
			setEmailError("Enter a valid email address.");
			return;
		}
		setEmailError("");
		setStep("email-password");
	};

	return (
		<div className="flex min-h-dvh flex-col text-[var(--text)]">
			<MobilePublicHeader activeRoute="/auth" />

			<main className="ss-page-enter flex w-full flex-1 flex-col items-center px-4 py-5">
				<GlassCard className="my-auto w-full max-w-sm rounded-[32px] p-5">
					<div className="border-b border-[var(--border)] pb-3.5">
						<h1 className="font-display text-xl font-bold text-[var(--text)]">
							Sign in to SmartSpend
						</h1>
						<p className="mt-1 text-sm leading-relaxed text-[var(--text-muted)]">
							Access your personal budget and expense history.
						</p>
					</div>

					{!configured ? (
						<div className="ss-surface-secondary mt-4 rounded-2xl p-3 text-xs text-[var(--text-muted)]">
							Sign-in is temporarily unavailable.
						</div>
					) : null}

					{authError ? (
						<div className="mt-4">
							<ErrorState title="Could not sign in" description={authError} />
						</div>
					) : null}

					{infoMessage ? (
						<div className="ss-surface-secondary mt-4 rounded-2xl p-3 text-xs text-[var(--text)]">
							{infoMessage}
						</div>
					) : null}

					{step === "choose" ? (
						<div key="choose" className="ss-row-enter mt-5 flex flex-col gap-3">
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
									setStep("email");
								}}
							>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Continue with email</span>
							</SecondaryButton>
						</div>
					) : null}

					{step === "email" ? (
						<form
							key="email"
							onSubmit={(event) => {
								event.preventDefault();
								handleEmailNext();
							}}
							className="ss-row-enter mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center gap-2">
								<IconButton
									icon={faArrowLeft}
									label="Back"
									size="sm"
									onClick={() => {
										setEmailError("");
										clearMessages();
										setStep("choose");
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

					{step === "email-password" ? (
						<form
							key="email-password"
							onSubmit={(event) => {
								event.preventDefault();
								void submitEmailAuth(emailIntent, email, password);
							}}
							className="ss-row-enter mt-5 flex flex-col gap-4"
						>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div className="flex min-w-0 items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Change email"
										size="sm"
										onClick={() => {
											clearMessages();
											setStep("email");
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
									className="!px-3 !text-xs min-h-11 shrink-0 text-xs font-semibold text-[var(--text)] underline underline-offset-4"
								>
									{emailIntent === "signin" ? "Create account" : "Sign in instead"}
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
									className="!px-3 !text-xs text-center text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
								>
									Forgot password?
								</SecondaryButton>
							) : null}
						</form>
					) : null}

					<div className="mt-6 border-t border-[var(--border)] pt-3.5 text-xs text-[var(--text-muted)]">
						<p>Your expenses and budgets stay linked to your personal account.</p>
					</div>
				</GlassCard>
			</main>
		</div>
	);
}
