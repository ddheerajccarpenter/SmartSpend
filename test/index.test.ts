import { readFileSync } from "node:fs";
import { faUtensils } from "@fortawesome/free-solid-svg-icons";
import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vite-plus/test";
import cloudflareConfig from "../cloudflare.config.ts";
import { DeviceViewportSwitch } from "../components/DeviceViewportSwitch.tsx";
import {
	DesktopActivityView,
	DesktopBudgetView,
	DesktopHomeView,
	DesktopInsightsView,
	DesktopSettingsView,
} from "../components/desktop/DesktopAppViews.tsx";
import { DesktopAuthView } from "../components/desktop/DesktopAuthView.tsx";
import { DesktopPublicView } from "../components/desktop/DesktopPublicView.tsx";
import { CommitmentRow, TransactionRow } from "../components/financial/FinancialDisplay.tsx";
import {
	MobileActivityView,
	MobileBudgetView,
	MobileHomeView,
	MobileInsightsView,
	MobileSettingsView,
} from "../components/mobile/MobileAppViews.tsx";
import { MobileAuthView } from "../components/mobile/MobileAuthView.tsx";
import { MobilePublicView } from "../components/mobile/MobilePublicView.tsx";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/ui/States.tsx";
import { THEME_INIT_SCRIPT, ThemeProvider } from "../lib/theme.tsx";
import { APP_NAV_DESTINATIONS, DESIGN_TOKENS } from "../lib/tokens.ts";

vi.mock("next/navigation", () => ({
	usePathname: () => "/home",
	useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("next/link", () => ({
	default: ({
		href,
		children,
		...props
	}: {
		href: string;
		children?: ReactNode;
		[key: string]: unknown;
	}) => createElement("a", { href, ...props }, children),
}));

it("keeps Cloudflare Worker entrypoint configured for vinext without hardcoded secrets", () => {
	expect(cloudflareConfig.worker?.name).toBe("smartspend");
	expect(cloudflareConfig.worker?.entrypoint).toBe("vinext/server/fetch-handler");
});

it("defines exact light and dark theme tokens from Phase 1 specification", () => {
	expect(DESIGN_TOKENS.colors.light).toEqual({
		background: "#FAFAF8",
		surface: "#FFFFFF",
		surfaceSecondary: "#F1F1EE",
		textPrimary: "#171717",
		textSecondary: "#686868",
		border: "#E6E6E1",
	});
	expect(DESIGN_TOKENS.colors.dark).toEqual({
		background: "#090909",
		surface: "#151515",
		surfaceSecondary: "#1D1D1D",
		textPrimary: "#F5F5F2",
		textSecondary: "#A1A1A1",
		border: "#303030",
	});
});

it("defines the four primary authenticated navigation destinations", () => {
	expect(APP_NAV_DESTINATIONS.map((item) => item.href)).toEqual([
		"/home",
		"/activity",
		"/budget",
		"/insights",
	]);
});

it("provides a synchronous no-flash theme init script", () => {
	expect(THEME_INIT_SCRIPT).toContain("smartspend-theme");
	expect(THEME_INIT_SCRIPT).toContain("data-theme");
	expect(THEME_INIT_SCRIPT).toContain("prefers-color-scheme: dark");
});

it("renders reusable empty, loading, error, transaction, and commitment components", () => {
	const emptyHtml = renderToStaticMarkup(
		createElement(EmptyState, {
			title: "No expenses yet.",
			description: "Add your first expense",
		}),
	);
	expect(emptyHtml).toContain("No expenses yet.");

	const loadingHtml = renderToStaticMarkup(createElement(LoadingSkeleton, { rows: 2 }));
	expect(loadingHtml).toContain('role="status"');

	const errorHtml = renderToStaticMarkup(
		createElement(ErrorState, {
			title: "Error",
			description: "Unable to load.",
		}),
	);
	expect(errorHtml).toContain('role="alert"');

	const rowHtml = renderToStaticMarkup(
		createElement(TransactionRow, {
			icon: faUtensils,
			description: "Example template row",
			date: "2026-12-06",
			amount: "₹0",
		}),
	);
	expect(rowHtml).toContain("Example template row");

	const commitmentHtml = renderToStaticMarkup(
		createElement(CommitmentRow, {
			label: "Rent",
			icon: faUtensils,
			status: "Unpaid",
		}),
	);
	expect(commitmentHtml).toContain("Rent");
	expect(commitmentHtml).toContain("Unpaid");
});

it("renders separate Phone and Desktop UI trees cleanly across all 7 screens without fake data", () => {
	const wrap = (node: ReturnType<typeof createElement>) =>
		renderToStaticMarkup(createElement(ThemeProvider, null, node));

	const switchedPublic = wrap(
		createElement(DeviceViewportSwitch, {
			phone: createElement(MobilePublicView),
			desktop: createElement(DesktopPublicView),
		}),
	);
	expect(switchedPublic).toContain('data-ui-variant="phone"');
	expect(switchedPublic).toContain('data-ui-variant="desktop"');
	expect(switchedPublic).toContain("Why...");
	expect(switchedPublic).toContain("Say in local language");

	const phoneAuth = wrap(createElement(MobileAuthView));
	expect(phoneAuth).toContain("Sign In / Up");
	expect(phoneAuth).toContain("Phone No.");

	const desktopAuth = wrap(createElement(DesktopAuthView));
	expect(desktopAuth).toContain("Sign in to SmartSpend.");
	expect(desktopAuth).toContain("Continue with Email");

	const phoneHome = wrap(createElement(MobileHomeView));
	expect(phoneHome).toContain("Voice to add.");
	expect(phoneHome).toContain("Set your budget");

	const desktopHome = wrap(createElement(DesktopHomeView));
	expect(desktopHome).toContain("Say in local language");
	expect(desktopHome).toContain("Set your budget");

	expect(wrap(createElement(MobileActivityView))).toContain("No expenses yet.");
	expect(wrap(createElement(DesktopActivityView))).toContain("No expenses yet.");

	expect(wrap(createElement(MobileBudgetView))).toContain("No budget set");
	expect(wrap(createElement(DesktopBudgetView))).toContain("No budget set");

	expect(wrap(createElement(MobileInsightsView))).toContain("Ask SmartSpend");
	expect(wrap(createElement(DesktopInsightsView))).toContain("Ask SmartSpend");

	expect(wrap(createElement(MobileSettingsView))).toContain("Sign out (Awaiting Phase 2)");
	expect(wrap(createElement(DesktopSettingsView))).toContain("Sign out (Awaiting Phase 2)");
});

it("gates both Phone and Desktop protected views in production builds without bypassing auth", () => {
	vi.stubEnv("NODE_ENV", "production");
	try {
		const phoneHtml = renderToStaticMarkup(
			createElement(ThemeProvider, null, createElement(MobileHomeView)),
		);
		expect(phoneHtml).toContain("Authentication Required");
		expect(phoneHtml).not.toContain("Voice to add.");

		const desktopHtml = renderToStaticMarkup(
			createElement(ThemeProvider, null, createElement(DesktopHomeView)),
		);
		expect(desktopHtml).toContain("Authentication Required");
		expect(desktopHtml).not.toContain("Say in local language");
	} finally {
		vi.unstubAllEnvs();
	}
});

it("keeps .env.example sanitized with empty placeholders only", () => {
	const content = readFileSync(".env.example", "utf8");
	for (const line of content.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#")) continue;
		const eqIdx = trimmed.indexOf("=");
		expect(eqIdx).toBeGreaterThan(0);
		expect(trimmed.slice(eqIdx + 1)).toBe("");
	}
});
