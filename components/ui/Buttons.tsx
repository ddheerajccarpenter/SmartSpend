import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type PrimaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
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
	const sizeClass =
		size === "sm"
			? "min-h-10 px-4 text-xs"
			: size === "lg"
				? "min-h-12 px-6 text-sm"
				: "min-h-11 px-5 text-xs sm:text-sm";

	return (
		<button
			type={type}
			className={`ss-pressable ss-state-layer ss-focus font-primary inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--accent)] bg-[var(--accent)] font-semibold text-[var(--accent-fg)] disabled:cursor-not-allowed disabled:opacity-45 ${sizeClass} ${fullWidth ? "w-full" : ""} ${className}`}
			{...props}
		>
			{children}
		</button>
	);
}

type SecondaryButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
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
	const sizeClass = size === "sm" ? "min-h-10 px-4 text-xs" : "min-h-11 px-5 text-xs sm:text-sm";

	return (
		<button
			type={type}
			className={`ss-pressable ss-state-layer ss-focus font-primary inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--surface)] font-medium text-[var(--text)] hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-45 ${sizeClass} ${fullWidth ? "w-full" : ""} ${className}`}
			{...props}
		>
			{children}
		</button>
	);
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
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
	...props
}: IconButtonProps) {
	const sizeClass =
		size === "sm"
			? "h-10 w-10 text-sm"
			: size === "lg"
				? "h-12 w-12 text-base"
				: "h-11 w-11 text-sm";

	const variantClass =
		variant === "accent"
			? "border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
			: variant === "ghost"
				? "border border-transparent bg-transparent text-[var(--text)] hover:bg-[var(--surface-2)]"
				: "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]";

	return (
		<button
			type={type}
			aria-label={label}
			title={label}
			className={`ss-pressable ss-state-layer ss-focus inline-flex shrink-0 items-center justify-center rounded-full disabled:cursor-not-allowed disabled:opacity-45 ${sizeClass} ${variantClass} ${className}`}
			{...props}
		>
			<FontAwesomeIcon icon={icon} />
		</button>
	);
}
