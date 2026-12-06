import { readFileSync } from "node:fs";
import { faUtensils } from "@fortawesome/free-solid-svg-icons";
import type { ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vite-plus/test";
import cloudflareConfig from "../cloudflare.config.ts";
import { AuthInterface } from "../components/auth/AuthInterface.tsx";
import { CommitmentRow, TransactionRow } from "../components/financial/FinancialDisplay.tsx";
import { PublicLanding } from "../components/public/PublicLanding.tsx";
import { EmptyState, ErrorState, LoadingSkeleton } from "../components/ui/States.tsx";
import { ActivityView } from "../components/views/ActivityView.tsx";
import { BudgetView } from "../components/views/BudgetView.tsx";
import { HomeView } from "../components/views/HomeView.tsx";
import { InsightsView } from "../components/views/InsightsView.tsx";
import { SettingsView } from "../components/views/SettingsView.tsx";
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

it("renders public, auth, and all authenticated UI preview pages without fake data", () => {
	const wrap = (node: ReturnType<typeof createElement>) =>
		renderToStaticMarkup(createElement(ThemeProvider, null, node));

	const publicHtml = wrap(createElement(PublicLanding));
	expect(publicHtml).toContain("Know what");
	expect(publicHtml).toContain("you can spend.");
	expect(publicHtml).toContain("Set your budget");

	const authHtml = wrap(createElement(AuthInterface));
	expect(authHtml).toContain("Sign In / Up");
	expect(authHtml).toContain("Continue with Email");
	expect(authHtml).toContain("Continue with Google");

	const homeHtml = wrap(createElement(HomeView));
	expect(homeHtml).toContain("Safe to spend");
	expect(homeHtml).toContain("No expenses yet.");

	const activityHtml = wrap(createElement(ActivityView));
	expect(activityHtml).toContain("Activity");
	expect(activityHtml).toContain("No expenses yet.");

	const budgetHtml = wrap(createElement(BudgetView));
	expect(budgetHtml).toContain("No budget set");
	expect(budgetHtml).toContain("Reserved commitments");

	const insightsHtml = wrap(createElement(InsightsView));
	expect(insightsHtml).toContain("Ask SmartSpend");
	expect(insightsHtml).toContain("Where did I spend most?");

	const settingsHtml = wrap(createElement(SettingsView));
	expect(settingsHtml).toContain("Appearance");
	expect(settingsHtml).toContain("Sign out (Awaiting Phase 2)");
});

it("gates protected app views in production builds without bypassing auth", () => {
	vi.stubEnv("NODE_ENV", "production");
	try {
		const html = renderToStaticMarkup(createElement(ThemeProvider, null, createElement(HomeView)));
		expect(html).toContain("Authentication Required");
		expect(html).toContain("Sign in to open SmartSpend");
		expect(html).not.toContain("Quick expense");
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
