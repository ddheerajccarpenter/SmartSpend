import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopSettingsView } from "@/components/desktop/DesktopAppViews";
import { MobileSettingsView } from "@/components/mobile/MobileAppViews";

export default function SettingsPage() {
	return <DeviceViewportSwitch phone={<MobileSettingsView />} desktop={<DesktopSettingsView />} />;
}
