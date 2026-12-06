import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopPublicView } from "@/components/desktop/DesktopPublicView";
import { MobilePublicView } from "@/components/mobile/MobilePublicView";

export default function PublicHomePage() {
	return <DeviceViewportSwitch phone={<MobilePublicView />} desktop={<DesktopPublicView />} />;
}
