import type { Metadata } from "next";
import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopAboutView } from "@/components/desktop/DesktopPublicView";
import { MobileAboutView } from "@/components/mobile/MobilePublicView";

export const metadata: Metadata = {
	title: "About — SmartSpend",
};

export default function AboutPage() {
	return <DeviceViewportSwitch phone={<MobileAboutView />} desktop={<DesktopAboutView />} />;
}
