"use client";

import type { ThemePreference } from "@/lib/theme";
import { useTheme } from "@/lib/theme";
import { faCircleHalfStroke, faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

const THEME_OPTIONS: Array<{
	value: ThemePreference;
	label: string;
	icon: typeof faSun;
}> = [
	{ value: "light", label: "Light", icon: faSun },
	{ value: "dark", label: "Dark", icon: faMoon },
	{ value: "system", label: "System", icon: faCircleHalfStroke },
];

type ThemeToggleProps = {
	variant?: "compact" | "segmented";
};

export function ThemeToggle({ variant = "compact" }: ThemeToggleProps) {
	const { preference, setPreference } = useTheme();

	if (variant === "segmented") {
		return (
			<div
				role="radiogroup"
				aria-label="Theme preference"
				className="inline-flex w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] p-1 sm:w-auto"
			>
				{THEME_OPTIONS.map((option) => {
					const selected = preference === option.value;
					return (
						<button
							key={option.value}
							type="button"
							role="radio"
							aria-checked={selected}
							onClick={() => setPreference(option.value)}
							className={`ss-pressable ss-focus font-primary flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold sm:flex-initial ${
								selected
									? "bg-[var(--accent)] text-[var(--accent-fg)]"
									: "text-[var(--text-muted)] hover:text-[var(--text)]"
							}`}
						>
							<FontAwesomeIcon icon={option.icon} className="text-xs" />
							<span>{option.label}</span>
						</button>
					);
				})}
			</div>
		);
	}

	const currentIndex = THEME_OPTIONS.findIndex((item) => item.value === preference);
	const current = THEME_OPTIONS[currentIndex >= 0 ? currentIndex : 2];
	const next = THEME_OPTIONS[(currentIndex + 1) % THEME_OPTIONS.length];

	return (
		<button
			type="button"
			onClick={() => setPreference(next.value)}
			aria-label={`Theme: ${current.label}. Switch to ${next.label} mode`}
			title={`Theme: ${current.label}`}
			className="ss-pressable ss-focus font-primary inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] hover:bg-[var(--surface-2)] sm:px-3.5"
		>
			<FontAwesomeIcon icon={current.icon} className="text-xs" />
			<span className="hidden sm:inline">{current.label}</span>
		</button>
	);
}
