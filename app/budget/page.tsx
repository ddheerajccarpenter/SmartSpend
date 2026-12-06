import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopBudgetView } from "@/components/desktop/DesktopAppViews";
import { MobileBudgetView } from "@/components/mobile/MobileAppViews";

export default function BudgetPage() {
	return (
		<ProtectedDeviceViewportSwitch phone={<MobileBudgetView />} desktop={<DesktopBudgetView />} />
	);
}
