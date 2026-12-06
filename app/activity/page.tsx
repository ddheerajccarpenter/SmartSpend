import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopActivityView } from "@/components/desktop/DesktopAppViews";
import { MobileActivityView } from "@/components/mobile/MobileAppViews";

export default function ActivityPage() {
	return <DeviceViewportSwitch phone={<MobileActivityView />} desktop={<DesktopActivityView />} />;
}
