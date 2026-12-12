"use client";

import { faXmark } from "@fortawesome/free-solid-svg-icons";
import type { ReactNode } from "react";
import {
	GlassDialog,
	GlassDialogContent,
	GlassDialogDescription,
	GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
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
	return (
		<GlassDialog
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen) onClose();
			}}
		>
			<GlassDialogContent
				dim={0.4}
 tint={0.94}
 blur={12}
				className={
					variant === "sheet"
						? "ss-mobile-sheet !w-full !rounded-t-[28px] !rounded-b-none !px-4 !pt-4 sm:!px-6"
						: "w-[min(30rem,calc(100%-2rem))] rounded-[34px] px-6 pt-6 pb-5"
				}
			>
				<div className="ss-divider-bottom flex shrink-0 items-start justify-between gap-3 pb-3">
					<div className="min-w-0">
						<GlassDialogTitle className="font-primary text-base font-semibold text-[var(--text)]">
							{title}
						</GlassDialogTitle>
						{description ? (
							<GlassDialogDescription className="!mt-1.5 text-xs">
								{description}
							</GlassDialogDescription>
						) : null}
					</div>
					<IconButton icon={faXmark} label="Close dialog" size="sm" onClick={onClose} />
				</div>
				<div className="ss-dialog-fields -mx-1 min-h-0 min-w-0 flex-auto overflow-y-auto overscroll-contain px-1 py-1">
					{children}
				</div>
			</GlassDialogContent>
		</GlassDialog>
	);
}

type ModalProps = Omit<DialogShellProps, "variant">;

export function Modal(props: ModalProps) {
	return <DialogShell {...props} variant="modal" />;
}

type BottomSheetProps = Omit<DialogShellProps, "variant">;

export function BottomSheet(props: BottomSheetProps) {
	return <DialogShell {...props} variant="sheet" />;
}
