import { readFileSync } from "node:fs";
import { faUtensils } from "@fortawesome/free-solid-svg-icons";
import { NextRequest } from "next/server";
import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vite-plus/test";
import { GET as authCallbackGet } from "../app/auth/callback/route.ts";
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
import {
	DesktopAboutView,
	DesktopHowItWorksView,
	DesktopPublicView,
} from "../components/desktop/DesktopPublicView.tsx";
import { CommitmentRow, TransactionRow } from "../components/financial/FinancialDisplay.tsx";
import { LiquidNavigationDock } from "../components/navigation/Navigation.tsx";
import {
	MobileActivityView,
	MobileBudgetView,
	MobileHomeView,
	MobileInsightsView,
	MobileSettingsView,
} from "../components/mobile/MobileAppViews.tsx";
import { MobileAuthView } from "../components/mobile/MobileAuthView.tsx";
import {
	MobileAboutView,
	MobileHowItWorksView,
	MobilePublicView,
} from "../components/mobile/MobilePublicView.tsx";
import {
	EmptyState,
	ErrorState,
	LoadingSkeleton,
	skeletonVariantForPath,
} from "../components/ui/States.tsx";
import { SupabaseConfigProvider } from "../lib/supabase/config-context.tsx";
import { TabWorkspaceContext } from "../lib/navigation/tab-context.tsx";
import { THEME_INIT_SCRIPT, ThemeProvider } from "../lib/theme.tsx";
import { APP_NAV_DESTINATIONS, DESIGN_TOKENS } from "../lib/tokens.ts";
import { proxy } from "../proxy.ts";

vi.mock("next/navigation", () => ({
	usePathname: () => "/home",
	useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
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
	const prodCfg = cloudflareConfig({ mode: "production", isPreview: false });
	expect(prodCfg.worker?.name).toBe("smartspend");
	expect(prodCfg.worker?.entrypoint).toBe("vinext/server/fetch-handler");
	expect(prodCfg.worker?.env).not.toHaveProperty("SUPABASE_URL");

	const devCfg = cloudflareConfig({ mode: "development", isPreview: false });
	expect(devCfg.worker?.env).toHaveProperty("SUPABASE_URL");
	expect(devCfg.worker?.env).toHaveProperty("SUPABASE_PUBLISHABLE_KEY");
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

it("defines the primary authenticated navigation destinations including Rooms", () => {
	expect(APP_NAV_DESTINATIONS.map((item) => item.href)).toEqual([
		"/home",
		"/activity",
		"/budget",
		"/rooms",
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
	expect(loadingHtml).toContain("ss-skeleton");

	for (const path of ["/home", "/activity", "/budget", "/insights", "/settings"]) {
		const variant = skeletonVariantForPath(path);
		const variantHtml = renderToStaticMarkup(
			createElement(LoadingSkeleton, { variant, label: "Loading SmartSpend" }),
		);
		expect(variantHtml).toContain('role="status"');
		expect(variantHtml).toContain("ss-skeleton");
	}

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

it("renders separate Phone and Desktop UI trees cleanly across all 7 routes with loading gates", () => {
	const wrap = (node: ReturnType<typeof createElement>) =>
		renderToStaticMarkup(
			createElement(
				ThemeProvider,
				null,
				createElement(SupabaseConfigProvider, {
					value: { configured: false, url: "", publishableKey: "" },
					children: node,
				}),
			),
		);

	const switchedPublic = wrap(
		createElement(DeviceViewportSwitch, {
			phone: createElement(MobilePublicView),
			desktop: createElement(DesktopPublicView),
		}),
	);
	expect(switchedPublic).toContain('data-ui-variant="phone"');
	expect(switchedPublic).toContain('data-ui-variant="desktop"');
	expect(switchedPublic.match(/aria-label="Monthly budget preview"/g)).toHaveLength(2);
	expect(switchedPublic).toContain("Unpaid bills");
	expect(switchedPublic).toContain("Safe to spend");
	expect(switchedPublic).toContain("English or Hinglish");
	expect(switchedPublic).toContain('href="/about"');
	expect(switchedPublic).toContain('href="/how-it-works"');
	expect(switchedPublic).not.toContain('href="#');
	expect(switchedPublic).not.toContain("1. Set your budget");
	expect(switchedPublic).not.toContain("Phase ");

	const switchedAbout = wrap(
		createElement(DeviceViewportSwitch, {
			phone: createElement(MobileAboutView),
			desktop: createElement(DesktopAboutView),
		}),
	);
	expect(switchedAbout).toContain("About SmartSpend");
	expect(switchedAbout).toContain("Built for student budgets");
	expect(switchedAbout).not.toContain("1. Set your budget");

	const switchedHow = wrap(
		createElement(DeviceViewportSwitch, {
			phone: createElement(MobileHowItWorksView),
			desktop: createElement(DesktopHowItWorksView),
		}),
	);
	expect(switchedHow).toContain("1. Set your budget");
	expect(switchedHow).toContain("2. Record expenses");
	expect(switchedHow).toContain("3. Understand spending");
	expect(switchedHow).not.toContain("Built for student budgets");

	const mobileAuthHtml = wrap(createElement(MobileAuthView));
	expect(mobileAuthHtml).toContain("Sign in to SmartSpend");
	expect(mobileAuthHtml).toContain("Continue with Google");
	expect(mobileAuthHtml).toContain("Continue with email");
	expect(mobileAuthHtml).not.toContain("Phone No.");
	expect(mobileAuthHtml).not.toContain("Supabase");

	const desktopAuthHtml = wrap(createElement(DesktopAuthView));
	expect(desktopAuthHtml).toContain("Sign in to SmartSpend");
	expect(desktopAuthHtml).toContain("Continue with Google");
	expect(desktopAuthHtml).toContain("Continue with email");
	expect(desktopAuthHtml).not.toContain("Continue with Phone");
	expect(desktopAuthHtml).not.toContain("Supabase");
	expect(desktopAuthHtml).not.toContain("Row Level Security");

	// Protected views show loading skeleton before auth resolves (no flashed financial data)
	for (const view of [
		MobileHomeView,
		DesktopHomeView,
		MobileActivityView,
		DesktopActivityView,
		MobileBudgetView,
		DesktopBudgetView,
		MobileInsightsView,
		DesktopInsightsView,
		MobileSettingsView,
		DesktopSettingsView,
	]) {
		const html = wrap(createElement(view));
		expect(html).toContain('role="status"');
	}
});

it("redirects unauthenticated requests on protected routes safely via proxy and handles OAuth callback errors", async () => {
	const protectedReq = new NextRequest("https://smartspend.local/budget?month=2026-12");
	const res = await proxy(protectedReq);
	expect(res.status).toBe(307);
	expect(res.headers.get("location")).toBe(
		"https://smartspend.local/auth?next=%2Fbudget%3Fmonth%3D2026-12",
	);

	const callbackCancelRes = await authCallbackGet(
		new Request("https://smartspend.local/auth/callback?error=access_denied&next=https://evil.com"),
	);
	expect(callbackCancelRes.status).toBe(307);
	expect(callbackCancelRes.headers.get("location")).toBe(
		"https://smartspend.local/auth?error=oauth_cancelled",
	);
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

it("renders smooth sliding navbar pill state across tabs and hides on settings", () => {
	const homeDock = renderToStaticMarkup(createElement(LiquidNavigationDock, { variant: "mobile" }));
	expect(homeDock).toContain("data-ss-nav-pill");
	expect(homeDock).toContain('data-glass-host=""');
	expect(homeDock.match(/aria-current="page"/g)).toHaveLength(1);
	expect(homeDock).not.toContain("<canvas");
	expect(homeDock).toContain("translate3d(0%, 0, 0)");
	expect(homeDock).toContain('draggable="false"');
	expect(homeDock).toContain('href="/home"');

	const budgetDock = renderToStaticMarkup(
		createElement(
			TabWorkspaceContext.Provider,
			{
				value: {
					pathname: "/budget",
					activeTab: "/budget",
					navigateTab: vi.fn(),
					onTabLinkClick: vi.fn(),
				},
			},
			createElement(LiquidNavigationDock, { variant: "desktop" }),
		),
	);
	expect(budgetDock).toContain("translate3d(200%, 0, 0)");
	expect(budgetDock).toContain("opacity-100");

	const settingsDock = renderToStaticMarkup(
		createElement(
			TabWorkspaceContext.Provider,
			{
				value: {
					pathname: "/settings",
					activeTab: "/settings",
					navigateTab: vi.fn(),
					onTabLinkClick: vi.fn(),
				},
			},
			createElement(LiquidNavigationDock, { variant: "mobile" }),
		),
	);
	expect(settingsDock).toContain("opacity-0");
});
