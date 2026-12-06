export const metadata = { robots: { index: false, follow: false } };
import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopRoomDetailView, MobileRoomDetailView } from "@/components/rooms/RoomDetailView";

export default async function RoomDetailPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	return (
		<ProtectedDeviceViewportSwitch
			phone={<MobileRoomDetailView roomId={id} />}
			desktop={<DesktopRoomDetailView roomId={id} />}
		/>
	);
}
