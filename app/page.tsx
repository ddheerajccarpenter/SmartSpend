import { pageMetadata, publicPages } from "@/lib/site";
export const generateMetadata = () => pageMetadata("/");
import { DeviceViewportSwitch } from "@/components/DeviceViewportSwitch";
import { DesktopPublicView } from "@/components/desktop/DesktopPublicView";
import { MobilePublicView } from "@/components/mobile/MobilePublicView";

export default function PublicHomePage() {
	return (
		<>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{
					__html: JSON.stringify({
						"@context": "https://schema.org",
						"@type": "WebApplication",
						name: "SmartSpend",
						applicationCategory: "FinanceApplication",
						operatingSystem: "Web",
						description: publicPages["/"][1],
					}),
				}}
			/>
			<DeviceViewportSwitch phone={<MobilePublicView />} desktop={<DesktopPublicView />} />
		</>
	);
}
