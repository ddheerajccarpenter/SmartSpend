import { pageMetadata } from "@/lib/site";
export const generateMetadata = () => pageMetadata("/how-it-works");

import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopHowItWorksView } from "@/components/desktop/DesktopPublicView";
import { MobileHowItWorksView } from "@/components/mobile/MobilePublicView";

export default function HowItWorksPage() {
	return (
		<DeviceViewportSwitch phone={<MobileHowItWorksView />} desktop={<DesktopHowItWorksView />} />
	);
}
