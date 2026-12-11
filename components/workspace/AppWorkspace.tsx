"use client";

import type { ReactNode } from "react";
import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { MobileAppShell } from "@/components/mobile/MobileAppShell";
import {
	MobileActivityContent,
	MobileBudgetContent,
	MobileHomeContent,
	MobileInsightsContent,
	MobileSettingsContent,
} from "@/components/mobile/MobileAppViews";
import { DesktopAppShell } from "@/components/desktop/DesktopAppShell";
import {
	DesktopActivityContent,
	DesktopBudgetContent,
	DesktopHomeContent,
	DesktopInsightsContent,
	DesktopSettingsContent,
} from "@/components/desktop/DesktopAppViews";
import { RoomsLandingContent } from "@/components/rooms/RoomsLandingView";
import { FinanceProvider } from "@/lib/finance/client-context";
import { type AppTabPath, useTabWorkspace } from "@/lib/navigation/tab-context";

function MobileTabContent({ activeTab }: { activeTab: AppTabPath }) {
	return (
		<MobileAppShell>
			{({ openQuickExpense }) => {
				switch (activeTab) {
					case "/home":
						return <MobileHomeContent openQuickExpense={openQuickExpense} />;
					case "/activity":
						return <MobileActivityContent openQuickExpense={openQuickExpense} />;
					case "/budget":
						return <MobileBudgetContent />;
					case "/rooms":
						return <RoomsLandingContent isDesktop={false} />;
					case "/insights":
						return <MobileInsightsContent />;
					case "/settings":
						return <MobileSettingsContent />;
				}
			}}
		</MobileAppShell>
	);
}

function DesktopTabContent({ activeTab }: { activeTab: AppTabPath }) {
	return (
		<DesktopAppShell>
			{({ openQuickExpense }) => {
				switch (activeTab) {
					case "/home":
						return <DesktopHomeContent openQuickExpense={openQuickExpense} />;
					case "/activity":
						return <DesktopActivityContent openQuickExpense={openQuickExpense} />;
					case "/budget":
						return <DesktopBudgetContent />;
					case "/rooms":
						return <RoomsLandingContent isDesktop />;
					case "/insights":
						return <DesktopInsightsContent />;
					case "/settings":
						return <DesktopSettingsContent />;
				}
			}}
		</DesktopAppShell>
	);
}

export function AppWorkspace({ children }: Readonly<{ children: ReactNode }>) {
	const workspace = useTabWorkspace();
	const activeTab = workspace?.activeTab ?? null;

	return (
		<FinanceProvider>
			{activeTab ? (
				<DeviceViewportSwitch
					phone={<MobileTabContent activeTab={activeTab} />}
					desktop={<DesktopTabContent activeTab={activeTab} />}
				/>
			) : (
				children
			)}
		</FinanceProvider>
	);
}
