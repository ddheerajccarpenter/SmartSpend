"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { FinanceProvider } from "@/lib/finance/client-context";

const ViewportActiveContext = createContext<boolean>(true);

export function useIsViewportActive(): boolean {
	return useContext(ViewportActiveContext);
}

const desktopQuery = "(min-width: 48rem)";
function subscribeViewport(update: () => void) {
	const media = window.matchMedia(desktopQuery);
	media.addEventListener("change", update);
	return () => media.removeEventListener("change", update);
}
const readDesktop = () => window.matchMedia(desktopQuery).matches;
const serverViewport = () => null;

type DeviceViewportSwitchProps = {
	phone: ReactNode;
	desktop: ReactNode;
};

/**
 * Keeps the dedicated Phone UI (<768px) and dedicated Desktop/PC UI (>=768px)
 * structurally separate rather than blending them into one generic layout.
 * Tracks the active media query after mount so hidden-variant hooks do not
 * duplicate API or Gemini requests.
 */
export function DeviceViewportSwitch({ phone, desktop }: DeviceViewportSwitchProps) {
	// CSS chooses the first paint on the server. After hydration mount only the
	// matching shell so hidden forms, glass effects and speech listeners stop.
	const isDesktop = useSyncExternalStore<boolean | null>(
		subscribeViewport,
		readDesktop,
		serverViewport,
	);

	return (
		<>
			<ViewportActiveContext.Provider value={isDesktop === false}>
				<div data-ui-variant="phone" className="min-w-0 md:hidden">
					{isDesktop !== true && phone}
				</div>
			</ViewportActiveContext.Provider>
			<ViewportActiveContext.Provider value={isDesktop === true}>
				<div data-ui-variant="desktop" className="hidden min-w-0 md:block">
					{isDesktop !== false && desktop}
				</div>
			</ViewportActiveContext.Provider>
		</>
	);
}

/**
 * Provides one shared FinanceProvider across both device shells on protected routes
 * so only a single /api/summary request runs per page load.
 */
export function ProtectedDeviceViewportSwitch({ phone, desktop }: DeviceViewportSwitchProps) {
	return (
		<FinanceProvider>
			<DeviceViewportSwitch phone={phone} desktop={desktop} />
		</FinanceProvider>
	);
}
