import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopInsightsView } from "@/components/desktop/DesktopAppViews";
import { MobileInsightsView } from "@/components/mobile/MobileAppViews";

export default function InsightsPage() {
	return <DeviceViewportSwitch phone={<MobileInsightsView />} desktop={<DesktopInsightsView />} />;
}
