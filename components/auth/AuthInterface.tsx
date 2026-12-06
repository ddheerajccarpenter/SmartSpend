"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
import {
	faArrowLeft,
	faEnvelope,
	faEye,
	faEyeSlash,
	faLock,
	faPhone,
	faUser,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PublicHeader } from "@/components/public/PublicHeader";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { StatusPill } from "@/components/ui/States";

type AuthMode = "choose" | "email" | "email-password" | "phone" | "phone-otp";

export function AuthInterface() {
	const [mode, setMode] = useState<AuthMode>("choose");
	const [email, setEmail] = useState("");
	const [emailError, setEmailError] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);

	const [countryCode, setCountryCode] = useState("+91");
	const [phone, setPhone] = useState("");
	const [phoneError, setPhoneError] = useState("");
	const [otp, setOtp] = useState("");
	const [showDevPreview, setShowDevPreview] = useState(false);

	useEffect(() => {
		setShowDevPreview(isDevUiPreviewEnabled());
	}, []);

	const handleEmailContinue = () => {
		const trimmed = email.trim();
		if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
			setEmailError("Enter a valid email address to preview the password step.");
			return;
		}
		setEmailError("");
		setMode("email-password");
	};

	const handlePhoneContinue = () => {
		const digits = phone.replace(/\D/g, "");
		if (digits.length < 7) {
			setPhoneError("Enter a phone number to preview the OTP step.");
			return;
		}
		setPhoneError("");
		setMode("phone-otp");
	};

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<PublicHeader activeRoute="/auth" />

			<main className="mx-auto flex max-w-md flex-col px-4 py-10 sm:py-14">
				<div className="ss-surface rounded-3xl p-6">
					<div className="ss-divider-bottom pb-4">
						<div className="flex items-center justify-between gap-2">
							<h1 className="font-display text-2xl font-bold text-[var(--text)]">Sign In / Up</h1>
							<StatusPill tone="warning">Phase 1 UI Only</StatusPill>
						</div>
						<p className="mt-1.5 text-xs text-[var(--text-muted)]">
							Authentication connects to Supabase Auth in Phase 2.
						</p>
					</div>

					{/* Initial progressive-disclosure chooser (Sketch 3) */}
					{mode === "choose" ? (
						<div className="mt-5 flex flex-col gap-3">
							<SecondaryButton fullWidth onClick={() => setMode("email")}>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Continue with Email</span>
							</SecondaryButton>

							<SecondaryButton fullWidth onClick={() => setMode("phone")}>
								<FontAwesomeIcon icon={faPhone} className="text-xs" />
								<span>Continue with Phone</span>
								<span className="text-[10px] text-[var(--text-muted)]">(Future)</span>
							</SecondaryButton>

							<div className="ss-divider-top my-1 pt-3">
								<PrimaryButton fullWidth disabled aria-describedby="google-auth-note">
									<FontAwesomeIcon icon={faUser} className="text-xs" />
									<span>Continue with Google</span>
								</PrimaryButton>
								<p
									id="google-auth-note"
									className="mt-2 text-center text-[11px] text-[var(--text-muted)]"
								>
									Google OAuth awaits Phase 2 Supabase configuration.
								</p>
							</div>
						</div>
					) : null}

					{/* Email step 1 */}
					{mode === "email" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								handleEmailContinue();
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center gap-2">
								<IconButton
									icon={faArrowLeft}
									label="Back to sign-in methods"
									size="sm"
									onClick={() => {
										setEmailError("");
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

							<PrimaryButton type="submit" fullWidth>
								Continue
							</PrimaryButton>
						</form>
					) : null}

					{/* Email step 2: password (progressive disclosure per Sketch 3) */}
					{mode === "email-password" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Edit email address"
										size="sm"
										onClick={() => setMode("email")}
									/>
									<span className="truncate text-xs font-medium text-[var(--text)]">{email}</span>
								</div>
							</div>

							<div className="flex flex-col gap-1.5">
								<label
									htmlFor="auth-password-input"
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
										id="auth-password-input"
										type={showPassword ? "text" : "password"}
										autoComplete="current-password"
										placeholder="Enter password"
										value={password}
										onChange={(event) => setPassword(event.target.value)}
										className="w-full bg-transparent py-2 text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]"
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

							<PrimaryButton type="submit" fullWidth disabled>
								Sign in (Awaiting Phase 2)
							</PrimaryButton>
							<p className="text-center text-[11px] text-[var(--text-muted)]">
								No credentials are submitted or stored during Phase 1.
							</p>
						</form>
					) : null}

					{/* Phone step 1 (visibly unavailable until Phase 2+) */}
					{mode === "phone" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								handlePhoneContinue();
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Back to sign-in methods"
										size="sm"
										onClick={() => {
											setPhoneError("");
											setMode("choose");
										}}
									/>
									<span className="font-primary text-xs font-semibold uppercase text-[var(--text-muted)]">
										Phone sign-in
									</span>
								</div>
								<StatusPill>Unavailable</StatusPill>
							</div>

							<div className="grid grid-cols-3 gap-2">
								<div className="flex flex-col gap-1.5">
									<label
										htmlFor="auth-country-code"
										className="font-primary text-xs font-semibold uppercase tracking-wide text-[var(--text)]"
									>
										Code
									</label>
									<select
										id="auth-country-code"
										value={countryCode}
										onChange={(event) => setCountryCode(event.target.value)}
										className="ss-focus tabular-nums min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--text)]"
									>
										<option value="+91">+91</option>
										<option value="+1">+1</option>
										<option value="+44">+44</option>
									</select>
								</div>
								<div className="col-span-2">
									<TextField
										label="Phone number"
										type="tel"
										inputMode="tel"
										placeholder="9876543210"
										value={phone}
										errorText={phoneError}
										onChange={(event) => setPhone(event.target.value)}
									/>
								</div>
							</div>

							<SecondaryButton type="submit" fullWidth>
								Preview OTP layout
							</SecondaryButton>
						</form>
					) : null}

					{/* Phone step 2: OTP layout preview (never sends OTP) */}
					{mode === "phone-otp" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Edit phone number"
										size="sm"
										onClick={() => setMode("phone")}
									/>
									<span className="tabular-nums text-xs font-medium text-[var(--text)]">
										{countryCode} {phone}
									</span>
								</div>
								<StatusPill>Unavailable</StatusPill>
							</div>

							<TextField
								label="6-digit OTP code"
								inputMode="numeric"
								maxLength={6}
								placeholder="000000"
								value={otp}
								onChange={(event) => setOtp(event.target.value)}
								helperText="OTP delivery is disabled in Phase 1."
							/>

							<PrimaryButton type="submit" fullWidth disabled>
								Verify OTP (Awaiting Backend)
							</PrimaryButton>
						</form>
					) : null}

					{/* Bottom dashed divider + about note (Sketch 3) */}
					<div className="ss-divider-top mt-6 pt-4 text-xs text-[var(--text-muted)]">
						<p>
							SmartSpend keeps authentication separate from Phase 1 UI work. No fake sessions are
							created here.
						</p>
						<div className="mt-3 flex flex-wrap items-center justify-between gap-2">
							<Link href="/" className="ss-focus font-primary font-semibold text-[var(--text)]">
								Back to Home
							</Link>
							{showDevPreview ? (
								<Link
									href="/home"
									className="ss-focus font-primary font-semibold text-[var(--text)] underline decoration-dashed underline-offset-4"
								>
									Open UI Preview (Dev)
								</Link>
							) : null}
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}
