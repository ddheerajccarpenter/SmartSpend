import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopHomeView } from "@/components/desktop/DesktopAppViews";
import { MobileHomeView } from "@/components/mobile/MobileAppViews";

export default function AppHomePage() {
	return <ProtectedDeviceViewportSwitch phone={<MobileHomeView />} desktop={<DesktopHomeView />} />;
}
