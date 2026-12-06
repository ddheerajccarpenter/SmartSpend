export const metadata = { robots: { index: false, follow: false } };
import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopAuthView } from "@/components/desktop/DesktopAuthView";
import { MobileAuthView } from "@/components/mobile/MobileAuthView";

export default function AuthPage() {
	return <DeviceViewportSwitch phone={<MobileAuthView />} desktop={<DesktopAuthView />} />;
}
