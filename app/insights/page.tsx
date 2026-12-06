import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopInsightsView } from "@/components/desktop/DesktopAppViews";
import { MobileInsightsView } from "@/components/mobile/MobileAppViews";

export default function InsightsPage() {
	return (
		<ProtectedDeviceViewportSwitch
			phone={<MobileInsightsView />}
			desktop={<DesktopInsightsView />}
		/>
	);
}
