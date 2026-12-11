"use client";

import { createContext, useContext, type MouseEvent } from "react";

export const APP_TAB_PATHS = [
	"/home",
	"/activity",
	"/budget",
	"/rooms",
	"/insights",
	"/settings",
] as const;

export type AppTabPath = (typeof APP_TAB_PATHS)[number];

export function matchAppTabPath(pathname: string | null | undefined): AppTabPath | null {
	if (!pathname) return null;
	for (const path of APP_TAB_PATHS) {
		if (pathname === path) return path;
	}
	return null;
}

export type TabWorkspaceContextValue = {
	/** Resolved pathname for active tab highlighting and center view selection. */
	pathname: string;
	/** Active primary tab when in persistent tab workspace mode, else null (e.g. /rooms/[id]). */
	activeTab: AppTabPath | null;
	/** Switch tabs smoothly in-place (zero reload) when inside tab workspace, or router.push when leaving /rooms/[id]. */
	navigateTab: (href: string) => void;
	/** Helper for <Link onClick> handlers: intercepts plain primary clicks to swap tabs cleanly. */
	onTabLinkClick: (href: string, event: MouseEvent<HTMLAnchorElement>) => void;
};

export const TabWorkspaceContext = createContext<TabWorkspaceContextValue | null>(null);

export function useTabWorkspace(): TabWorkspaceContextValue | null {
	return useContext(TabWorkspaceContext);
}
