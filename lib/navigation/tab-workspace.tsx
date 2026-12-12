"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type MouseEvent, type ReactNode } from "react";
import { matchAppTabPath, TabWorkspaceContext, type TabWorkspaceContextValue } from "./tab-context";

function isModifiedEvent(event: MouseEvent<HTMLAnchorElement>): boolean {
	return Boolean(
		event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0,
	);
}

export function TabWorkspaceProvider({ children }: Readonly<{ children: ReactNode }>) {
	const nextPathname = usePathname() || "/home";
	const router = useRouter();
	const [activePath, setActivePath] = useState<string>(nextPathname);

	useEffect(() => {
		setActivePath(nextPathname);
	}, [nextPathname]);

	useEffect(() => {
		const onPopState = () => {
			setActivePath(window.location.pathname || "/home");
		};
		window.addEventListener("popstate", onPopState);
		return () => window.removeEventListener("popstate", onPopState);
	}, []);

	const navigateTab = useCallback(
		(href: string) => {
			const currentTab = matchAppTabPath(activePath);
			const nextTab = matchAppTabPath(href);
			if (currentTab && nextTab) {
				if (href !== activePath && typeof window !== "undefined") {
					window.history.pushState(window.history.state, "", href);
				}
				setActivePath(href);
				if (typeof window !== "undefined") {
					window.scrollTo({ top: 0, behavior: "instant" });
				}
				return;
			}
			router.push(href);
		},
		[activePath, router],
	);

	const onTabLinkClick = useCallback(
		(href: string, event: MouseEvent<HTMLAnchorElement>) => {
			if (event.defaultPrevented || isModifiedEvent(event)) return;
			const currentTab = matchAppTabPath(activePath);
			const nextTab = matchAppTabPath(href);
			if (currentTab && nextTab) {
				event.preventDefault();
				navigateTab(href);
			}
		},
		[activePath, navigateTab],
	);

	const activeTab = matchAppTabPath(activePath);

	const value = useMemo<TabWorkspaceContextValue>(
		() => ({
			pathname: activePath,
			activeTab,
			navigateTab,
			onTabLinkClick,
		}),
		[activePath, activeTab, navigateTab, onTabLinkClick],
	);

	return <TabWorkspaceContext.Provider value={value}>{children}</TabWorkspaceContext.Provider>;
}
