"use client";

import {
	faCheck,
	faCircleInfo,
	faTriangleExclamation,
	faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useState } from "react";

export type ToastTone = "success" | "danger" | "info";

export type ToastPayload = {
	title: string;
	detail?: string;
	tone?: ToastTone;
	durationMs?: number;
};

type ToastItem = Required<Pick<ToastPayload, "title" | "tone">> & {
	id: string;
	detail?: string;
	durationMs: number;
};

const TOAST_EVENT = "smartspend:toast";

/**
 * Dispatches a global action confirmation toast shown in the top-right on desktop
 * and in a safe-area-aware compact banner at the top of phone screens.
 */
export function pushToast(payload: ToastPayload): void {
	if (typeof window === "undefined") return;
	window.dispatchEvent(new CustomEvent<ToastPayload>(TOAST_EVENT, { detail: payload }));
}

export function ToastViewport() {
	const [toasts, setToasts] = useState<ToastItem[]>([]);

	const dismiss = useCallback((id: string) => {
		setToasts((prev) => prev.filter((item) => item.id !== id));
	}, []);

	useEffect(() => {
		const handler = (event: Event) => {
			const custom = event as CustomEvent<ToastPayload>;
			const detail = custom.detail;
			if (!detail || !detail.title) return;

			const id =
				typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
					? crypto.randomUUID()
					: `${Date.now()}-${Math.random()}`;
			const entry: ToastItem = {
				id,
				title: detail.title,
				detail: detail.detail,
				tone: detail.tone ?? "success",
				durationMs: detail.durationMs ?? 3600,
			};

			setToasts((prev) => [entry, ...prev].slice(0, 3));
			window.setTimeout(() => {
				setToasts((prev) => prev.filter((item) => item.id !== id));
			}, entry.durationMs);
		};

		window.addEventListener(TOAST_EVENT, handler);
		return () => window.removeEventListener(TOAST_EVENT, handler);
	}, []);

	if (toasts.length === 0) return null;

	return (
		<div
			aria-live="polite"
			aria-label="Action notifications"
			className="pointer-events-none fixed inset-x-3 top-[max(0.75rem,env(safe-area-inset-top))] z-[70] flex flex-col gap-2 md:left-auto md:right-4 md:top-4 md:w-[340px]"
		>
			{toasts.map((item) => {
				const icon =
					item.tone === "danger"
						? faTriangleExclamation
						: item.tone === "info"
							? faCircleInfo
							: faCheck;
				const badgeTone =
					item.tone === "danger"
						? "bg-[var(--danger-soft)] text-[var(--danger)]"
						: item.tone === "info"
							? "bg-[var(--surface-2)] text-[var(--text)]"
							: "bg-[var(--positive-soft)] text-[var(--positive)]";

				return (
					<div
						key={item.id}
						role="status"
						className="ss-dialog-enter pointer-events-auto flex items-start justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-xs text-[var(--text)] shadow-md backdrop-blur-sm"
					>
						<div className="flex min-w-0 items-start gap-2.5">
							<span
								className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${badgeTone}`}
							>
								<FontAwesomeIcon icon={icon} />
							</span>
							<div className="min-w-0">
								<p className="font-primary truncate font-semibold text-[var(--text)]">
									{item.title}
								</p>
								{item.detail ? (
									<p className="mt-0.5 line-clamp-2 text-[11px] text-[var(--text-muted)]">
										{item.detail}
									</p>
								) : null}
							</div>
						</div>
						<button
							type="button"
							aria-label="Dismiss notification"
							onClick={() => dismiss(item.id)}
							className="ss-focus inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
						>
							<FontAwesomeIcon icon={faXmark} className="text-[11px]" />
						</button>
					</div>
				);
			})}
		</div>
	);
}
