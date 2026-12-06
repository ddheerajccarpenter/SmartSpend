import type { ReactNode } from "react";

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
