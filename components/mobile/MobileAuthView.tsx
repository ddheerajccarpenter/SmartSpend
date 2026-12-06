"use client";

import { isDevUiPreviewEnabled } from "@/lib/preview";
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
import { useEffect, useId, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { TextField } from "@/components/ui/Inputs";
import { StatusPill } from "@/components/ui/States";

type PhoneAuthStep = "choose" | "email" | "email-password" | "phone" | "phone-otp";

export function MobileAuthView() {
	const [menuOpen, setMenuOpen] = useState(false);
	const [step, setStep] = useState<PhoneAuthStep>("choose");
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

	const handleEmailNext = () => {
		const trimmed = email.trim();
		if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
			setEmailError("Enter a valid email address.");
			return;
		}
		setEmailError("");
		setStep("email-password");
	};

	const handlePhoneNext = () => {
		if (phone.replace(/\D/g, "").length < 7) {
			setPhoneError("Enter a valid phone number.");
			return;
		}
		setPhoneError("");
		setStep("phone-otp");
	};

	return (
		<div className="min-h-dvh bg-[var(--bg)] text-[var(--text)]">
			{/* Phone Login Header (Sketch 3 right: circular logo + hamburger, dotted line) */}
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
						{showDevPreview ? (
							<Link
								href="/home"
								onClick={() => setMenuOpen(false)}
								className="ss-focus font-primary flex min-h-11 items-center rounded-2xl px-3 text-xs font-semibold text-[var(--text-muted)]"
							>
								Phone UI Preview (Dev)
							</Link>
						) : null}
					</nav>
				) : null}
			</header>

			<main className="px-4 py-6">
				<div className="ss-surface mx-auto max-w-sm rounded-3xl p-5">
					<div className="ss-divider-bottom pb-3.5">
						<div className="flex items-center justify-between gap-2">
							<h1 className="font-display text-xl font-bold text-[var(--text)]">Sign In / Up</h1>
							<StatusPill tone="warning">UI Only</StatusPill>
						</div>
					</div>

					{step === "choose" ? (
						<div className="mt-5 flex flex-col gap-3">
							<SecondaryButton fullWidth onClick={() => setStep("email")}>
								<FontAwesomeIcon icon={faEnvelope} className="text-xs" />
								<span>Email</span>
							</SecondaryButton>

							<SecondaryButton fullWidth onClick={() => setStep("phone")}>
								<FontAwesomeIcon icon={faPhone} className="text-xs" />
								<span>Phone No.</span>
								<span className="text-[10px] text-[var(--text-muted)]">(Future)</span>
							</SecondaryButton>

							<div className="ss-divider-top mt-1 pt-3">
								<PrimaryButton fullWidth disabled>
									<FontAwesomeIcon icon={faUser} className="text-xs" />
									<span>Continue with Google</span>
								</PrimaryButton>
								<p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
									Google sign-in awaits Phase 2 backend.
								</p>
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

					{step === "email-password" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center gap-2">
								<IconButton
									icon={faArrowLeft}
									label="Change email"
									size="sm"
									onClick={() => setStep("email")}
								/>
								<span className="truncate text-xs font-medium text-[var(--text)]">{email}</span>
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

					{step === "phone" ? (
						<form
							onSubmit={(event) => {
								event.preventDefault();
								handlePhoneNext();
							}}
							className="mt-5 flex flex-col gap-4"
						>
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<IconButton
										icon={faArrowLeft}
										label="Back"
										size="sm"
										onClick={() => {
											setPhoneError("");
											setStep("choose");
										}}
									/>
									<span className="font-primary text-xs font-semibold uppercase text-[var(--text-muted)]">
										Phone
									</span>
								</div>
								<StatusPill>Unavailable</StatusPill>
							</div>
							<div className="grid grid-cols-3 gap-2">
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
										className="ss-focus tabular-nums min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-2 text-sm text-[var(--text)]"
									>
										<option value="+91">+91</option>
										<option value="+1">+1</option>
										<option value="+44">+44</option>
									</select>
								</div>
								<div className="col-span-2">
									<TextField
										label="Phone No."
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
								Preview OTP step
							</SecondaryButton>
						</form>
					) : null}

					{step === "phone-otp" ? (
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
										label="Change phone"
										size="sm"
										onClick={() => setStep("phone")}
									/>
									<span className="tabular-nums text-xs text-[var(--text)]">
										{countryCode} {phone}
									</span>
								</div>
								<StatusPill>Unavailable</StatusPill>
							</div>
							<TextField
								label="OTP"
								inputMode="numeric"
								maxLength={6}
								placeholder="000000"
								value={otp}
								onChange={(event) => setOtp(event.target.value)}
								helperText="OTP sending is disabled in Phase 1."
							/>
							<PrimaryButton type="submit" fullWidth disabled>
								Verify OTP (Awaiting Backend)
							</PrimaryButton>
						</form>
					) : null}

					<div className="ss-divider-top mt-6 pt-3.5 text-xs text-[var(--text-muted)]">
						<p>about: Phase 1 displays authentication layout only without fake sessions.</p>
						{showDevPreview ? (
							<Link
								href="/home"
								className="ss-focus font-primary mt-2 inline-block font-semibold text-[var(--text)] underline decoration-dashed underline-offset-4"
							>
								Open Phone UI Preview (Dev)
							</Link>
						) : null}
					</div>
				</div>
			</main>
		</div>
	);
}
