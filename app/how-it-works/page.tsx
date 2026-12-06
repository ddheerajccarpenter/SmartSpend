import type { Metadata } from "next";
import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopHowItWorksView } from "@/components/desktop/DesktopPublicView";
import { MobileHowItWorksView } from "@/components/mobile/MobilePublicView";

export const metadata: Metadata = {
	title: "How It Works — SmartSpend",
};

export default function HowItWorksPage() {
	return (
		<DeviceViewportSwitch phone={<MobileHowItWorksView />} desktop={<DesktopHowItWorksView />} />
	);
}
