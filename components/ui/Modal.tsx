"use client";

import { faXmark } from "@fortawesome/free-solid-svg-icons";
import type { ReactNode } from "react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "./Buttons";

type DialogShellProps = {
	open: boolean;
	onClose: () => void;
	title: string;
	description?: string;
	children: ReactNode;
	variant: "modal" | "sheet";
};

function DialogShell({ open, onClose, title, description, children, variant }: DialogShellProps) {
	const titleId = useId();
	const panelRef = useRef<HTMLDivElement>(null);
	const previousFocusRef = useRef<HTMLElement | null>(null);
	const onCloseRef = useRef(onClose);

	useEffect(() => {
		onCloseRef.current = onClose;
	}, [onClose]);

	// Depend strictly on [open] so parent state changes during typing never re-run
	// focus management and steal cursor position from child inputs.
	useEffect(() => {
		if (!open) return;

		previousFocusRef.current =
			document.activeElement instanceof HTMLElement ? document.activeElement : null;

		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";

		const focusTarget = panelRef.current?.querySelector<HTMLElement>(
			'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
		);
		focusTarget?.focus();

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.preventDefault();
				onCloseRef.current();
			}
		};

		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.body.style.overflow = previousOverflow;
			document.removeEventListener("keydown", handleKeyDown);
			previousFocusRef.current?.focus();
		};
	}, [open]);

	if (!open) return null;

	const containerAlign =
		variant === "sheet"
			? "items-end justify-center sm:items-center sm:p-4"
			: "items-center justify-center p-4";

	const panelShape =
		variant === "sheet"
			? "ss-sheet-enter w-full max-w-lg rounded-t-3xl border-t sm:rounded-3xl sm:border"
			: "ss-dialog-enter w-full max-w-md rounded-3xl border";

	const dialogNode = (
		<div
			className={`fixed inset-0 z-50 flex ${containerAlign}`}
			role="dialog"
			aria-modal="true"
			aria-labelledby={titleId}
		>
			<div
				aria-hidden="true"
				onClick={onClose}
				className="ss-backdrop-enter fixed inset-0 bg-black/60"
			/>
			<div
				ref={panelRef}
				className={`relative z-10 max-h-[88dvh] overflow-y-auto border-[var(--border)] bg-[var(--surface)] p-5 text-[var(--text)] shadow-lg sm:p-6 ${panelShape} ${
					variant === "sheet" ? "ss-safe-bottom sm:pb-6" : ""
				}`}
			>
				{variant === "sheet" ? (
					<div
						aria-hidden="true"
						className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--border-dashed)] sm:hidden"
					/>
				) : null}
				<div className="ss-divider-bottom mb-4 flex items-start justify-between gap-3 pb-3">
					<div>
						<h2
							id={titleId}
							className="font-primary text-sm font-bold uppercase tracking-wide text-[var(--text)]"
						>
							{title}
						</h2>
						{description ? (
							<p className="mt-1 text-xs text-[var(--text-muted)]">{description}</p>
						) : null}
					</div>
					<IconButton icon={faXmark} label="Close dialog" size="sm" onClick={onClose} />
				</div>
				{children}
			</div>
		</div>
	);

	if (typeof document === "undefined") return dialogNode;
	return createPortal(dialogNode, document.body);
}

type ModalProps = Omit<DialogShellProps, "variant">;

export function Modal(props: ModalProps) {
	return <DialogShell {...props} variant="modal" />;
}

type BottomSheetProps = Omit<DialogShellProps, "variant">;

export function BottomSheet(props: BottomSheetProps) {
	return <DialogShell {...props} variant="sheet" />;
}
