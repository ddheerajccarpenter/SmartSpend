"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "smartspend-theme";

/**
 * Synchronous inline script injected into <head> before paint so the correct
 * theme applies immediately without a light/dark flash on initial load.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var p=localStorage.getItem(k);var m=(p==="light"||p==="dark"||p==="system")?p:"system";var r=m==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):m;var d=document.documentElement;d.setAttribute("data-theme",r);d.setAttribute("data-theme-preference",m);d.classList.toggle("dark",r==="dark");d.style.colorScheme=r;}catch(e){}})();`;

type ThemeContextValue = {
	preference: ThemePreference;
	resolvedTheme: ResolvedTheme;
	setPreference: (next: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function resolveSystemTheme(): ResolvedTheme {
	if (typeof window === "undefined") return "light";
	return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function readStoredPreference(): ThemePreference {
	if (typeof window === "undefined") return "system";
	try {
		const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
		if (raw === "light" || raw === "dark" || raw === "system") {
			return raw;
		}
	} catch {
		// Ignore storage access restrictions.
	}
	return "system";
}

function applyThemeToDocument(preference: ThemePreference, resolved: ResolvedTheme): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	root.setAttribute("data-theme", resolved);
	root.setAttribute("data-theme-preference", preference);
	root.classList.toggle("dark", resolved === "dark");
	root.style.colorScheme = resolved;
}

export function ThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
	// Keep initial SSR + first client hydration pass identical; THEME_INIT_SCRIPT handles pre-paint theming.
	const [preference, setPreferenceState] = useState<ThemePreference>("system");
	const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("light");
	const [hydrated, setHydrated] = useState(false);

	const resolvedTheme: ResolvedTheme = preference === "system" ? systemTheme : preference;

	useEffect(() => {
		setPreferenceState(readStoredPreference());
		setSystemTheme(resolveSystemTheme());
		setHydrated(true);
	}, []);

	useEffect(() => {
		if (typeof window === "undefined") return;
		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const handleChange = () => {
			setSystemTheme(media.matches ? "dark" : "light");
		};
		media.addEventListener("change", handleChange);
		return () => media.removeEventListener("change", handleChange);
	}, []);

	useEffect(() => {
		if (!hydrated) return;
		applyThemeToDocument(preference, resolvedTheme);
	}, [hydrated, preference, resolvedTheme]);

	const setPreference = useCallback((next: ThemePreference) => {
		setPreferenceState(next);
		try {
			window.localStorage.setItem(THEME_STORAGE_KEY, next);
		} catch {
			// Ignore storage access restrictions.
		}
		const nextResolved = next === "system" ? resolveSystemTheme() : next;
		applyThemeToDocument(next, nextResolved);
	}, []);

	const value = useMemo(
		() => ({
			preference,
			resolvedTheme,
			setPreference,
		}),
		[preference, resolvedTheme, setPreference],
	);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
	const ctx = useContext(ThemeContext);
	if (!ctx) {
		throw new Error("useTheme must be used within a ThemeProvider.");
	}
	return ctx;
}
