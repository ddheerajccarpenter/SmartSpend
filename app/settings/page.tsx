export const metadata = { robots: { index: false, follow: false } };
import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopSettingsView } from "@/components/desktop/DesktopAppViews";
import { MobileSettingsView } from "@/components/mobile/MobileAppViews";

export default function SettingsPage() {
	return (
		<ProtectedDeviceViewportSwitch
			phone={<MobileSettingsView />}
			desktop={<DesktopSettingsView />}
		/>
	);
}
