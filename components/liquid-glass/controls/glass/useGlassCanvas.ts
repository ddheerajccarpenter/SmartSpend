"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { GlassViewHandle, GlassViewSpec, GlassViewStats } from "./runtime";

/**
 * Registers a canvas with the shared glass renderer. The spec is read fresh every
 * frame, so callers keep animation state in refs and simply return a new spec.
 */
export function useGlassCanvas(spec: GlassViewSpec, enabled = true) {
	const [failed, setFailed] = useState(false);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const specRef = useRef(spec);
	specRef.current = spec;
	const handle = useRef<GlassViewHandle | null>(null);

	useEffect(() => {
		if (!enabled || failed) return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		let disposed = false;
		// The renderer loads lazily: it is the control's own chunk, fetched when one is on the page.
		import("./runtime")
			.then(({ getGlassRuntime }) => getGlassRuntime())
			.then((runtime) => (disposed ? null : runtime.createView(canvas, () => specRef.current)))
			.then((view) => {
				if (disposed) view?.dispose();
				else handle.current = view;
			})
			.catch(() => {
				if (!disposed) setFailed(true);
			});
		return () => {
			disposed = true;
			handle.current?.dispose();
			handle.current = null;
		};
	}, [enabled, failed]);

	// Any React render (new props, theme, size) repaints once.
	useEffect(() => {
		handle.current?.invalidate();
	});

	const invalidate = useCallback(() => handle.current?.invalidate(), []);
	/** Running totals of GPU passes for this canvas (zero until the renderer is up). */
	const stats = useCallback(
		(): GlassViewStats => handle.current?.stats() ?? { renders: 0, ms: 0 },
		[],
	);
	return { canvasRef, invalidate, stats, failed };
}
