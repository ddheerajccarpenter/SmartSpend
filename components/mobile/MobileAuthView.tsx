"use client";

import {
	faArrowLeft,
	faBars,
	faEnvelope,
	faEye,
	faEyeSlash,
	faLock,
	faPhone,
	faUser,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useId, useState } from "react";
import { useSupabaseAuthActions } from "@/lib/supabase/use-auth-actions";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { ErrorState, StatusPill } from "@/components/ui/States";

type PhoneAuthStep = "choose" | "email" | "email-password" | "phone";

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

	const [menuOpen, setMenuOpen] = useState(false);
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
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
				<div className="flex h-14 items-center justify-between gap-2 px-4">
					<Link href="/" aria-label="SmartSpend Home" className="ss-focus rounded-full">
						<BrandMark compact showWordmark={false} />
					</Link>
					<div className="flex items-center gap-1.5">
						<ThemeToggle variant="compact" />
						<IconButton
							icon={menuOpen ? faXmark : faBars}
							label={menuOpen ? "Close menu" : "Open menu"}
							aria-expanded={menuOpen}
							size="sm"
							onClick={() => setMenuOpen((prev) => !prev)}
						/>
					</div>
				</div>
				{menuOpen ? (
					<nav
						aria-label="Phone auth menu"
						className="ss-divider-top bg-[var(--surface)] px-4 py-3"
					>
						<Link
							href="/"
							onClick={() => setMenuOpen(false)}
							className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text)]"
						>
							Back to Home
						</Link>
					</nav>
				) : null}
			</header>

			<main className="px-4 py-6">
				<div className="ss-surface mx-auto max-w-sm rounded-3xl p-5">
					<div className="ss-divider-bottom pb-3.5">
						<div className="flex items-center justify-between gap-2">
							<h1 className="font-display text-xl font-bold text-[var(--text)]">Sign In / Up</h1>
							{!configured ? <StatusPill tone="warning">Unconfigured</StatusPill> : null}
						</div>
					</div>

					{authError ? (
						<div className="mt-4">
							<ErrorState title="Authentication error" description={authError} />
						</div>
					) : null}

					{infoMessage ? (
						<div className="ss-surface-secondary mt-4 rounded-2xl p-3 text-xs text-[var(--text)]">
							{infoMessage}
						</div>
					) : null}

					{step === "choose" ? (
						<div className="mt-5 flex flex-col gap-3">
							<SecondaryButton
								fullWidth
								disabled={busy || !configured}
								onClick={() => {
									clearMessages();
									setStep("email");
								}}
							>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Email</span>
							</SecondaryButton>

							<SecondaryButton
								fullWidth
								onClick={() => {
									clearMessages();
									setStep("phone");
								}}
							>
								<FontAwesomeIcon icon={faPhone} className="text-xs" />
								<span>Phone No.</span>
								<span className="text-[10px] text-[var(--text-muted)]">(Future)</span>
							</SecondaryButton>

							<div className="ss-divider-top mt-1 pt-3">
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

					{step === "email" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								handleEmailNext();
							}}
							className="mt-5 flex flex-col gap-4"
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
									Email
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
							onSubmit={(event) => {
								event.preventDefault();
								void submitEmailAuth(emailIntent, email, password);
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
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
									<span className="truncate text-xs font-medium text-[var(--text)]">{email}</span>
								</div>
								<button
									type="button"
									onClick={() =>
										setEmailIntent((prev) => (prev === "signin" ? "signup" : "signin"))
									}
									className="ss-focus font-primary shrink-0 text-[11px] font-semibold text-[var(--text)] underline decoration-dashed underline-offset-4"
								>
									{emailIntent === "signin" ? "Create account" : "Sign in instead"}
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
										className="mr-2 text-xs text-[var(--text-muted)]"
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
									className="ss-focus font-primary text-center text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]"
								>
									Forgot password?
								</button>
							) : null}
						</form>
					) : null}

					{step === "phone" ? (
						<div className="mt-5 flex flex-col gap-4">
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Back"
										size="sm"
										onClick={() => setStep("choose")}
									/>
									<span className="font-primary text-xs font-semibold uppercase text-[var(--text-muted)]">
										Phone No.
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

					<div className="ss-divider-top mt-6 pt-3.5 text-xs text-[var(--text-muted)]">
						<p>about: SmartSpend secures your ledger with Supabase Auth and Row Level Security.</p>
					</div>
				</div>
			</main>
		</div>
	);
}
