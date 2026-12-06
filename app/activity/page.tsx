import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopActivityView } from "@/components/desktop/DesktopAppViews";
import { MobileActivityView } from "@/components/mobile/MobileAppViews";

export default function ActivityPage() {
	return (
		<ProtectedDeviceViewportSwitch
			phone={<MobileActivityView />}
			desktop={<DesktopActivityView />}
		/>
	);
}
