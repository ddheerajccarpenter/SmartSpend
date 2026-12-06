"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { FinanceProvider } from "@/lib/finance/client-context";

const ViewportActiveContext = createContext<boolean>(true);

export function useIsViewportActive(): boolean {
	return useContext(ViewportActiveContext);
}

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
	const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

	useEffect(() => {
		if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
			setIsDesktop(false);
			return;
		}
		const media = window.matchMedia("(min-width: 768px)");
		const sync = () => setIsDesktop(media.matches);
		sync();
		media.addEventListener("change", sync);
		return () => media.removeEventListener("change", sync);
	}, []);

	return (
		<>
			<ViewportActiveContext.Provider value={isDesktop === false}>
				<div data-ui-variant="phone" className="min-w-0 md:hidden">
					{phone}
				</div>
			</ViewportActiveContext.Provider>
			<ViewportActiveContext.Provider value={isDesktop === true}>
				<div data-ui-variant="desktop" className="hidden min-w-0 md:block">
					{desktop}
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
