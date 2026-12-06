"use client";

import type { ReactNode } from "react";
import { FinanceProvider } from "@/lib/finance/client-context";

type DeviceViewportSwitchProps = {
	phone: ReactNode;
	desktop: ReactNode;
};

/**
 * Keeps the dedicated Phone UI (<768px) and dedicated Desktop/PC UI (>=768px)
 * structurally separate rather than blending them into one generic layout.
 */
export function DeviceViewportSwitch({ phone, desktop }: DeviceViewportSwitchProps) {
	return (
		<>
			<div data-ui-variant="phone" className="md:hidden">
				{phone}
			</div>
			<div data-ui-variant="desktop" className="hidden md:block">
				{desktop}
			</div>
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
