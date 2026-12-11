import type { ReactNode } from "react";
import { AppWorkspace } from "@/components/workspace/AppWorkspace";
import { TabWorkspaceProvider } from "@/lib/navigation/tab-workspace";

export default function AuthenticatedAppLayout({ children }: Readonly<{ children: ReactNode }>) {
	return (
		<TabWorkspaceProvider>
			<AppWorkspace>{children}</AppWorkspace>
		</TabWorkspaceProvider>
	);
}
