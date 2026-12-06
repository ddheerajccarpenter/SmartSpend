export const metadata = { robots: { index: false, follow: false } };
import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopRoomsView, MobileRoomsView } from "@/components/rooms/RoomsLandingView";

export default function RoomsPage() {
	return (
		<ProtectedDeviceViewportSwitch phone={<MobileRoomsView />} desktop={<DesktopRoomsView />} />
	);
}
