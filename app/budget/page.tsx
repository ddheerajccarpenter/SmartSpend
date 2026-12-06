import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopBudgetView } from "@/components/desktop/DesktopAppViews";
import { MobileBudgetView } from "@/components/mobile/MobileAppViews";

export default function BudgetPage() {
	return <DeviceViewportSwitch phone={<MobileBudgetView />} desktop={<DesktopBudgetView />} />;
}
