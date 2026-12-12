"use client";

import {
	createContext,
	useContext,
	useEffect,
	useLayoutEffect,
	useMemo,
	useState,
	type ReactNode,
} from "react";

type GlassPerfValue = {
	lowGpu: boolean;
};

const GlassPerfContext = createContext<GlassPerfValue>({ lowGpu: true });

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function detectLowGpuDevice(): boolean {
	if (typeof window === "undefined" || typeof navigator === "undefined") return false;
	const reducedTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
	const reducedMotion =
		window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
		document.documentElement.getAttribute("data-motion") === "reduce";
	const nav = navigator as Navigator & {
		deviceMemory?: number;
		connection?: { saveData?: boolean };
	};
	const lowCores = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
	const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
	const saveData = Boolean(nav.connection?.saveData);
	return reducedTransparency || reducedMotion || lowCores || lowMem || saveData;
}

export function GlassPerfProvider({ children }: Readonly<{ children: ReactNode }>) {
	const [lowGpu, setLowGpu] = useState(true);

	useIsomorphicLayoutEffect(() => {
		if (typeof window === "undefined") return;
		const sync = () => {
			const next = detectLowGpuDevice();
			setLowGpu(next);
			if (next) {
				document.documentElement.setAttribute("data-low-gpu", "true");
			} else {
				document.documentElement.removeAttribute("data-low-gpu");
			}
		};
		sync();

		const transparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
		const mMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
		transparency.addEventListener("change", sync);
		mMotion.addEventListener("change", sync);

		const mo = new MutationObserver(sync);
		mo.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["data-motion"],
		});

		return () => {
			transparency.removeEventListener("change", sync);
			mMotion.removeEventListener("change", sync);
			mo.disconnect();
		};
	}, []);

	const value = useMemo(() => ({ lowGpu }), [lowGpu]);
	return <GlassPerfContext.Provider value={value}>{children}</GlassPerfContext.Provider>;
}

export function useGlassPerf(): GlassPerfValue {
	return useContext(GlassPerfContext);
}
