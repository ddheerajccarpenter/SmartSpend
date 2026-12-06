"use client";
import "@/lib/fontawesome";
import { useEffect } from "react";
export function ClipboardScope() {
	useEffect(() => {
		const guard = (event: ClipboardEvent) => {
			const el = event.target instanceof Element ? event.target : null;
			if (
				!el?.closest(
					'input, textarea, [contenteditable="true"], [contenteditable="plaintext-only"]',
				)
			)
				event.preventDefault();
		};
		for (const type of ["copy", "cut", "paste"] as const) document.addEventListener(type, guard);
		return () => {
			for (const type of ["copy", "cut", "paste"] as const)
				document.removeEventListener(type, guard);
		};
	}, []);
	return null;
}
