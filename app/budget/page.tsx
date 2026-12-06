export const metadata = { robots: { index: false, follow: false } };
import { ProtectedDeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopBudgetView } from "@/components/desktop/DesktopAppViews";
import { MobileBudgetView } from "@/components/mobile/MobileAppViews";

export default function BudgetPage() {
	return (
		<ProtectedDeviceViewportSwitch phone={<MobileBudgetView />} desktop={<DesktopBudgetView />} />
	);
}
