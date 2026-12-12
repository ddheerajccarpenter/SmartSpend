"use client";

import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ReactNode } from "react";
import { GlassButton, type GlassButtonProps } from "@/components/liquid-glass";

type PrimaryButtonProps = Omit<GlassButtonProps, "children" | "material" | "size"> & {
	children: ReactNode;
	fullWidth?: boolean;
	size?: "sm" | "md" | "lg";
};

export function PrimaryButton({
	children,
	className = "",
	fullWidth = false,
	size = "md",
	type = "button",
	...props
}: PrimaryButtonProps) {
	return (
		<GlassButton
			type={type}
			material="tinted"
			size={size}
			tempo="quick"
			className={`font-primary bg-[var(--accent)] text-[var(--accent-fg)] ${fullWidth ? "w-full" : ""} ${className}`}
			{...props}
		>
			{children}
		</GlassButton>
	);
}

type SecondaryButtonProps = Omit<GlassButtonProps, "children" | "material" | "size"> & {
	children: ReactNode;
	fullWidth?: boolean;
	size?: "sm" | "md";
};

export function SecondaryButton({
	children,
	className = "",
	fullWidth = false,
	size = "md",
	type = "button",
	...props
}: SecondaryButtonProps) {
	return (
		<GlassButton
			type={type}
			material="clear"
			size={size}
			tint={0.68}
			tempo="quick"
			className={`font-primary ${fullWidth ? "w-full" : ""} ${className}`}
			{...props}
		>
			{children}
		</GlassButton>
	);
}

type IconButtonProps = Omit<GlassButtonProps, "children" | "material" | "size" | "icon"> & {
	icon: IconDefinition;
	label: string;
	variant?: "surface" | "ghost" | "accent";
	size?: "sm" | "md" | "lg";
};

export function IconButton({
	icon,
	label,
	variant = "surface",
	size = "md",
	className = "",
	type = "button",
	onClick,
	disabled,
	...props
}: IconButtonProps) {
	const sizeClass =
		size === "sm"
			? "!h-11 !w-11 !px-0 text-sm"
			: size === "lg"
				? "!h-12 !w-12 !px-0 text-base"
				: "!h-11 !w-11 !px-0 text-sm";

	const isAccent = variant === "accent";

	return (
		<GlassButton
			type={type}
			material={isAccent ? "tinted" : "clear"}
			tint={variant === "ghost" ? 0.35 : 0.65}
			size={size}
			tempo="quick"
			aria-label={label}
			title={label}
			onClick={onClick}
			disabled={disabled}
			className={`shrink-0 ${
				isAccent ? "bg-[var(--accent)] text-[var(--accent-fg)]" : ""
			} ${sizeClass} ${className}`}
			{...props}
		>
			<FontAwesomeIcon icon={icon} />
		</GlassButton>
	);
}
