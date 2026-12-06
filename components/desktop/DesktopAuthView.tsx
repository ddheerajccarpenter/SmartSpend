"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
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
import { useEffect, useId, useState } from "react";
import { DesktopPublicHeader } from "@/components/desktop/DesktopPublicView";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { StatusPill } from "@/components/ui/States";

type DesktopAuthMode = "choose" | "email" | "email-password" | "phone" | "phone-otp";

export function DesktopAuthView() {
	const [mode, setMode] = useState<DesktopAuthMode>("choose");
	const [email, setEmail] = useState("");
	const [emailError, setEmailError] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [countryCode, setCountryCode] = useState("+91");
	const [phone, setPhone] = useState("");
	const [phoneError, setPhoneError] = useState("");
	const [otp, setOtp] = useState("");
	const [showDevPreview, setShowDevPreview] = useState(false);

	const passwordId = useId();
	const codeId = useId();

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
		if (phone.replace(/\D/g, "").length < 7) {
			setPhoneError("Enter a phone number to preview the OTP step.");
			return;
		}
		setPhoneError("");
		setMode("phone-otp");
	};

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			<DesktopPublicHeader activeRoute="/auth" />

			<main className="mx-auto grid max-w-5xl grid-cols-12 items-start gap-10 px-8 py-14">
				{/* Left desktop context panel */}
				<section className="col-span-5 pt-2">
					<StatusPill tone="warning">Phase 1 UI Only</StatusPill>
					<h1 className="font-display mt-4 text-4xl font-bold leading-tight text-[var(--text)]">
						Sign in to SmartSpend.
					</h1>
					<p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
						Use Email, Google, or future Phone sign-in once Phase 2 Supabase Auth is connected. No
						sessions are simulated here.
					</p>

					<div className="ss-surface-secondary mt-6 rounded-2xl p-5">
						<div className="flex items-start gap-3">
							<FontAwesomeIcon
								icon={faShieldHalved}
								className="mt-0.5 text-sm text-[var(--text)]"
							/>
							<div className="text-xs leading-relaxed text-[var(--text-muted)]">
								<p className="font-primary font-semibold uppercase text-[var(--text)]">
									Progressive disclosure
								</p>
								<p className="mt-1">
									Choose a method first; password or OTP fields appear only after the identifier
									step.
								</p>
							</div>
						</div>
					</div>

					<div className="mt-6 flex items-center gap-4 text-xs">
						<Link href="/" className="ss-focus font-primary font-semibold text-[var(--text)]">
							Back to Home
						</Link>
						{showDevPreview ? (
							<Link
								href="/home"
								className="ss-focus font-primary font-semibold text-[var(--text)] underline decoration-dashed underline-offset-4"
							>
								Open PC UI Preview (Dev)
							</Link>
						) : null}
					</div>
				</section>

				{/* Right desktop auth card */}
				<section className="ss-surface col-span-7 rounded-3xl p-7">
					<div className="ss-divider-bottom flex items-center justify-between pb-4">
						<h2 className="font-display text-2xl font-bold text-[var(--text)]">Sign In / Up</h2>
						<span className="text-xs text-[var(--text-muted)]">Awaiting Phase 2</span>
					</div>

					{mode === "choose" ? (
						<div className="mt-6 flex flex-col gap-3">
							<SecondaryButton fullWidth onClick={() => setMode("email")}>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Continue with Email</span>
							</SecondaryButton>

							<SecondaryButton fullWidth onClick={() => setMode("phone")}>
								<FontAwesomeIcon icon={faPhone} className="text-xs" />
								<span>Continue with Phone</span>
								<span className="text-[10px] text-[var(--text-muted)]">(Future)</span>
							</SecondaryButton>

							<div className="ss-divider-top mt-2 pt-4">
								<PrimaryButton fullWidth disabled>
									<FontAwesomeIcon icon={faUser} className="text-xs" />
									<span>Continue with Google</span>
								</PrimaryButton>
								<p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
									Google OAuth awaits Phase 2 Supabase configuration.
								</p>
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

					{mode === "email-password" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
							}}
							className="mt-6 flex flex-col gap-4"
						>
							<div className="flex items-center gap-2">
								<IconButton
									icon={faArrowLeft}
									label="Edit email"
									size="sm"
									onClick={() => setMode("email")}
								/>
								<span className="text-xs font-medium text-[var(--text)]">{email}</span>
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
							<PrimaryButton type="submit" fullWidth disabled>
								Sign in (Awaiting Phase 2)
							</PrimaryButton>
						</form>
					) : null}

					{mode === "phone" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								handlePhoneContinue();
							}}
							className="mt-6 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Back"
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
							<div className="grid grid-cols-3 gap-3">
								<div className="flex flex-col gap-1.5">
									<label
										htmlFor={codeId}
										className="font-primary text-xs font-semibold uppercase text-[var(--text)]"
									>
										Code
									</label>
									<select
										id={codeId}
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

					{mode === "phone-otp" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
							}}
							className="mt-6 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Edit phone"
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
				</section>
			</main>
		</div>
	);
}
