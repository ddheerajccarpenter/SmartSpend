import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopHomeView } from "@/components/desktop/DesktopAppViews";
import { MobileHomeView } from "@/components/mobile/MobileAppViews";

export default function AppHomePage() {
	return <DeviceViewportSwitch phone={<MobileHomeView />} desktop={<DesktopHomeView />} />;
}
