"use client";

import type { ThemePreference } from "@/lib/theme";
import { useTheme } from "@/lib/theme";
import { faCircleHalfStroke, faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { GlassButton, GlassTabs } from "@/components/liquid-glass";

const THEME_OPTIONS: Array<{
	value: ThemePreference;
	label: string;
	icon: typeof faSun;
}> = [
	{ value: "light", label: "Light", icon: faSun },
	{ value: "dark", label: "Dark", icon: faMoon },
	{ value: "system", label: "Follow system", icon: faCircleHalfStroke },
];

type ThemeToggleProps = {
	variant?: "compact" | "segmented";
};

export function ThemeToggle({ variant = "compact" }: ThemeToggleProps) {
	const { preference, resolvedTheme, setPreference } = useTheme();

	if (variant === "segmented") {
		return (
			<GlassTabs
				aria-label="Theme preference"
				value={preference}
				onValueChange={setPreference}
				size="lg"
				highlightClassName="bg-white shadow-sm dark:bg-neutral-700"
				className="w-full sm:w-auto"
				options={THEME_OPTIONS.map((option) => ({
					value: option.value,
					label: option.label,
					icon: <FontAwesomeIcon icon={option.icon} className="text-xs" />,
				}))}
			/>
		);
	}

	const current = THEME_OPTIONS[resolvedTheme === "dark" ? 1 : 0];
	const next = THEME_OPTIONS[resolvedTheme === "dark" ? 0 : 1];

	return (
		<GlassButton
			type="button"
			material="clear"
			tint={0.68}
			size="sm"
			tempo="quick"
			onClick={() => setPreference(next.value)}
			aria-label={`Theme: ${current.label}. Switch to ${next.label} mode`}
			title={`Theme: ${current.label}`}
			icon={<FontAwesomeIcon icon={current.icon} className="text-xs" />}
			iconPosition="start"
			className="font-primary !h-10 !px-3 text-xs sm:!px-3.5"
		>
			<span className="hidden sm:inline">{current.label}</span>
		</GlassButton>
	);
}
