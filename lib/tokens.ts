import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";
import {
	faChartSimple,
	faHouse,
	faReceipt,
	faUsers,
	faWallet,
} from "@fortawesome/free-solid-svg-icons";

export {
	EXPENSE_CATEGORIES,
	type ExpenseCategory,
	type ExpenseCategoryOption,
} from "./finance/categories";

export const DESIGN_TOKENS = {
	colors: {
		light: {
			background: "#FAFAF8",
			surface: "#FFFFFF",
			surfaceSecondary: "#F1F1EE",
			textPrimary: "#171717",
			textSecondary: "#686868",
			border: "#E6E6E1",
		},
		dark: {
			background: "#090909",
			surface: "#151515",
			surfaceSecondary: "#1D1D1D",
			textPrimary: "#F5F5F2",
			textSecondary: "#A1A1A1",
			border: "#303030",
		},
	},
	radii: {
		sm: "10px",
		md: "16px",
		lg: "22px",
		pill: "9999px",
	},
	motion: {
		fastMs: 140,
		normalMs: 180,
		exitMs: 150,
	},
	nav: {
		mobileHeightPx: 68,
		desktopHeaderHeightPx: 64,
		maxContentWidthPx: 1040,
	},
} as const;

export type AppNavDestination = {
	href: "/home" | "/activity" | "/budget" | "/rooms" | "/insights";
	label: string;
	shortLabel: string;
	icon: IconDefinition;
};

export const APP_NAV_DESTINATIONS: readonly AppNavDestination[] = [
	{ href: "/home", label: "Home", shortLabel: "Home", icon: faHouse },
	{ href: "/activity", label: "Activity", shortLabel: "Activity", icon: faReceipt },
	{ href: "/budget", label: "Budget", shortLabel: "Budget", icon: faWallet },
	{ href: "/rooms", label: "Rooms", shortLabel: "Rooms", icon: faUsers },
	{ href: "/insights", label: "Insights", shortLabel: "Insights", icon: faChartSimple },
] as const;
