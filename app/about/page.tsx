import { pageMetadata } from "@/lib/site";
export const generateMetadata = () => pageMetadata("/about");

import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopAboutView } from "@/components/desktop/DesktopPublicView";
import { MobileAboutView } from "@/components/mobile/MobilePublicView";

export default function AboutPage() {
	return <DeviceViewportSwitch phone={<MobileAboutView />} desktop={<DesktopAboutView />} />;
}
