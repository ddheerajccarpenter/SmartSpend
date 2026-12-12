"use client";

import type { ThemeOrigin, ThemePreference } from "@/lib/theme";
import { useTheme } from "@/lib/theme";
import { faCircleHalfStroke, faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useRef } from "react";
import { GlassButton, GlassTabs } from "@/components/liquid-glass";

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
	const { preference, resolvedTheme, setPreference } = useTheme();
	const pointerOriginRef = useRef<ThemeOrigin | undefined>(undefined);

	if (variant === "segmented") {
		return (
			<div
				className="inline-flex w-full sm:w-auto"
				onPointerDownCapture={(e) => {
					pointerOriginRef.current = { x: e.clientX, y: e.clientY };
				}}
				onKeyDownCapture={() => {
					pointerOriginRef.current = undefined;
				}}
			>
				<GlassTabs
					aria-label="Theme preference"
					value={preference}
					onValueChange={(next) => {
						const origin = pointerOriginRef.current;
						pointerOriginRef.current = undefined;
						setPreference(next, origin);
					}}
					size="lg"
					highlightClassName="bg-white shadow-sm dark:bg-neutral-700"
					className="ss-theme-options w-full sm:w-auto"
					options={THEME_OPTIONS.map((option) => ({
						value: option.value,
						label: option.label,
						icon: <FontAwesomeIcon icon={option.icon} className="text-xs" />,
					}))}
				/>
			</div>
		);
	}

	const current = THEME_OPTIONS[resolvedTheme === "dark" ? 1 : 0];
	const next = THEME_OPTIONS[resolvedTheme === "dark" ? 0 : 1];

	return (
		<GlassButton
			type="button"
			material="clear"
			tint={0.74}
			optics={{
				bendMode: "bezel",
				refraction: 1.15,
				rimShine: 0.4,
				dark: { tintColor: "#282828", tint: 0.8 },
			}}
			size="sm"
			tempo="quick"
			onClick={(e) => {
				const hasPointer = e.clientX !== 0 || e.clientY !== 0;
				const origin: ThemeOrigin | undefined = hasPointer
					? { x: e.clientX, y: e.clientY }
					: (() => {
							const rect = e.currentTarget.getBoundingClientRect();
							return rect.width > 0
								? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
								: undefined;
						})();
				setPreference(next.value, origin);
			}}
			aria-label={`Theme: ${current.label}. Switch to ${next.label} mode`}
			title={`Theme: ${current.label}`}
			icon={<FontAwesomeIcon icon={current.icon} className="text-xs" />}
			iconPosition="start"
			className="font-primary !h-11 min-w-11 !px-3 text-xs sm:!px-3.5"
		>
			<span className="hidden sm:inline">{current.label}</span>
		</GlassButton>
	);
}
