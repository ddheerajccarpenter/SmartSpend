"use client";

import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type ThemeOrigin = { x: number; y: number };

export const THEME_STORAGE_KEY = "smartspend-theme";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Synchronous inline script injected into <head> before paint so the correct
 * theme applies immediately without a light/dark flash on initial load.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)};var p=localStorage.getItem(k);var m=(p==="light"||p==="dark"||p==="system")?p:"system";var r=m==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):m;var d=document.documentElement;d.setAttribute("data-theme",r);d.setAttribute("data-theme-preference",m);d.classList.toggle("dark",r==="dark");d.style.colorScheme=r;}catch(e){}})();`;

type ThemeContextValue = {
	preference: ThemePreference;
	resolvedTheme: ResolvedTheme;
	setPreference: (next: ThemePreference, origin?: ThemeOrigin) => void;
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

function isReducedMotionPreferred(): boolean {
	if (typeof window === "undefined" || typeof document === "undefined") return false;
	return (
		window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
		document.documentElement.getAttribute("data-motion") === "reduce"
	);
}

function waitPaintFrames(count: number): Promise<void> {
	return new Promise((resolve) => {
		let settled = false;
		const finish = () => {
			if (settled) return;
			settled = true;
			resolve();
		};
		const timer = window.setTimeout(finish, 60);
		const step = (remaining: number) => {
			if (remaining <= 0) {
				window.clearTimeout(timer);
				finish();
				return;
			}
			window.requestAnimationFrame(() => step(remaining - 1));
		};
		step(count);
	});
}

function applyThemeToDocument(preference: ThemePreference, resolved: ResolvedTheme): void {
	if (typeof document === "undefined") return;
	const root = document.documentElement;
	const isDark = resolved === "dark";
	if (root.getAttribute("data-theme") !== resolved) {
		root.setAttribute("data-theme", resolved);
	}
	if (root.getAttribute("data-theme-preference") !== preference) {
		root.setAttribute("data-theme-preference", preference);
	}
	if (root.classList.contains("dark") !== isDark) {
		root.classList.toggle("dark", isDark);
	}
	if (root.style.colorScheme !== resolved) {
		root.style.colorScheme = resolved;
	}
}

export function ThemeProvider({ children }: Readonly<{ children: ReactNode }>) {
	// Keep initial SSR + first client hydration pass identical; THEME_INIT_SCRIPT handles pre-paint theming.
	const [preference, setPreferenceState] = useState<ThemePreference>("system");
	const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("light");
	const [hydrated, setHydrated] = useState(false);

	const preferenceRef = useRef<ThemePreference>(preference);
	const activeTransitionRef = useRef<ViewTransition | null>(null);

	const resolvedTheme: ResolvedTheme = preference === "system" ? systemTheme : preference;
	preferenceRef.current = preference;

	useIsomorphicLayoutEffect(() => {
		const initialPref = readStoredPreference();
		const initialSystem = resolveSystemTheme();
		const initialResolved = initialPref === "system" ? initialSystem : initialPref;
		preferenceRef.current = initialPref;
		setPreferenceState(initialPref);
		setSystemTheme(initialSystem);
		applyThemeToDocument(initialPref, initialResolved);
		setHydrated(true);
	}, []);

	const runThemeChange = useCallback(
		(
			nextPref: ThemePreference,
			nextResolved: ResolvedTheme,
			syncReactState: () => void,
			origin?: ThemeOrigin,
		) => {
			if (typeof document === "undefined" || typeof window === "undefined") {
				syncReactState();
				return;
			}
			const root = document.documentElement;
			const prevResolved: ResolvedTheme =
				root.getAttribute("data-theme") === "dark" ? "dark" : "light";
			const docWithVT = document as Document & {
				startViewTransition?: (cb: () => void | Promise<void>) => ViewTransition;
			};
			// A whole-page snapshot can swallow the next tap while the phone is
			// painting its new glass textures. Let the controls update in place.
			const canAnimate =
				!window.matchMedia("(max-width: 47.999rem), (pointer: coarse)").matches &&
				root.dataset.lowGpu !== "true" &&
				!document.hidden &&
				nextResolved !== prevResolved &&
				!isReducedMotionPreferred() &&
				typeof docWithVT.startViewTransition === "function";

			if (!canAnimate || !docWithVT.startViewTransition) {
				applyThemeToDocument(nextPref, nextResolved);
				syncReactState();
				return;
			}

			try {
				activeTransitionRef.current?.skipTransition();
			} catch {
				// Ignore already-finished transitions.
			}

			if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
				const x = Math.max(0, Math.min(window.innerWidth, origin.x));
				const y = Math.max(0, Math.min(window.innerHeight, origin.y));
				const radius = Math.hypot(
					Math.max(x, window.innerWidth - x),
					Math.max(y, window.innerHeight - y),
				);
				root.style.setProperty("--ss-theme-x", `${x}px`);
				root.style.setProperty("--ss-theme-y", `${y}px`);
				root.style.setProperty("--ss-theme-r", `${Math.ceil(radius)}px`);
				root.dataset.themeTransition = "reveal";
			} else {
				root.style.removeProperty("--ss-theme-x");
				root.style.removeProperty("--ss-theme-y");
				root.style.removeProperty("--ss-theme-r");
				root.dataset.themeTransition = "fade";
			}

			const transition = docWithVT.startViewTransition(async () => {
				root.classList.add("ss-theme-switching");
				applyThemeToDocument(nextPref, nextResolved);
				flushSync(() => {
					syncReactState();
				});
				// Allow WebGL2 Liquid Glass surfaces and controls to sample the new theme synchronously.
				await waitPaintFrames(2);
			});

			activeTransitionRef.current = transition;

			transition.ready
				.finally(() => {
					root.classList.remove("ss-theme-switching");
				})
				.catch(() => {
					root.classList.remove("ss-theme-switching");
				});

			transition.finished
				.finally(() => {
					root.classList.remove("ss-theme-switching");
					if (activeTransitionRef.current === transition) {
						activeTransitionRef.current = null;
						delete root.dataset.themeTransition;
						root.style.removeProperty("--ss-theme-x");
						root.style.removeProperty("--ss-theme-y");
						root.style.removeProperty("--ss-theme-r");
					}
				})
				.catch(() => {
					root.classList.remove("ss-theme-switching");
				});
		},
		[],
	);

	useEffect(() => {
		if (typeof window === "undefined") return;
		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const handleMediaChange = () => {
			const nextSys: ResolvedTheme = media.matches ? "dark" : "light";
			const currentPref = preferenceRef.current;
			if (currentPref === "system") {
				runThemeChange("system", nextSys, () => setSystemTheme(nextSys));
			} else {
				setSystemTheme(nextSys);
			}
		};
		const handleStorageChange = (event: StorageEvent) => {
			if (event.key !== THEME_STORAGE_KEY) return;
			const nextPref = readStoredPreference();
			const nextSys = resolveSystemTheme();
			const nextResolved = nextPref === "system" ? nextSys : nextPref;
			preferenceRef.current = nextPref;
			runThemeChange(nextPref, nextResolved, () => {
				setSystemTheme(nextSys);
				setPreferenceState(nextPref);
			});
		};
		media.addEventListener("change", handleMediaChange);
		window.addEventListener("storage", handleStorageChange);
		return () => {
			media.removeEventListener("change", handleMediaChange);
			window.removeEventListener("storage", handleStorageChange);
		};
	}, [runThemeChange]);

	useEffect(() => {
		if (!hydrated) return;
		applyThemeToDocument(preference, resolvedTheme);
	}, [hydrated, preference, resolvedTheme]);

	const setPreference = useCallback(
		(next: ThemePreference, origin?: ThemeOrigin) => {
			preferenceRef.current = next;
			try {
				window.localStorage.setItem(THEME_STORAGE_KEY, next);
			} catch {
				// Ignore storage access restrictions.
			}
			const nextSystem = resolveSystemTheme();
			const nextResolved = next === "system" ? nextSystem : next;
			runThemeChange(
				next,
				nextResolved,
				() => {
					setSystemTheme(nextSystem);
					setPreferenceState(next);
				},
				origin,
			);
		},
		[runThemeChange],
	);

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
