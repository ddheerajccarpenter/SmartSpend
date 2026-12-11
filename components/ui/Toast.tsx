"use client";

import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";

export type ToastTone = "success" | "danger" | "info";

export type ToastPayload = {
	title: string;
	detail?: string;
	tone?: ToastTone;
	durationMs?: number;
};

/**
 * Dispatches a global action confirmation toast rendered by Liquid Glass GlassToaster.
 */
export function pushToast(payload: ToastPayload): void {
	if (typeof window === "undefined") return;
	const options = {
		description: payload.detail,
		duration: payload.durationMs ?? 3600,
	};
	if (payload.tone === "danger") {
		toast.error(payload.title, options);
	} else if (payload.tone === "info") {
		toast.info(payload.title, options);
	} else {
		toast.success(payload.title, options);
	}
}

export function ToastViewport() {
	return (
		<GlassToaster
			title="SmartSpend"
			side="top"
			align="end"
			offset={76}
			aria-label="Action notifications"
		/>
	);
}
