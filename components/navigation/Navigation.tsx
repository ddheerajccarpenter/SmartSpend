"use client";

import { GlassLayer, type GlassOptics } from "@/components/liquid-glass";
import { DockGesture } from "@/lib/navigation/dock-gesture";
import { useTabWorkspace } from "@/lib/navigation/tab-context";
import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const dockOptics: GlassOptics = {
	bendMode: "bezel",
	bendDepth: 0.44,
	refraction: 1.25,
	dispersion: 0.06,
	rimShine: 0.48,
	shadow: 0.45,
	shadowSoftness: 1.25,
	borderColor: "#161616",
	borderAlpha: 0.1,
	dark: { tintColor: "#1d1d1d", tint: 0.91, borderColor: "#ffffff", borderAlpha: 0.18 },
};

const pillOptics: GlassOptics = {
	bendMode: "bezel",
	bendDepth: 0.35,
	rimShine: 0.6,
	dispersion: 0,
	shadow: 0.18,
	shadowSoftness: 0.35,
	shadowOffset: 0.15,
	borderColor: "#000000",
	borderAlpha: 0.1,
	dark: { borderColor: "#ffffff", borderAlpha: 0.23 },
};

export function LiquidNavigationDock({ variant }: { variant: "mobile" | "desktop" }) {
	const nextPathname = usePathname();
	const tabWorkspace = useTabWorkspace();
	const pathname = tabWorkspace?.pathname ?? nextPathname;
	const activeDestination = APP_NAV_DESTINATIONS.find((item) => pathname.startsWith(item.href));
	const activeValue = activeDestination?.href ?? null;
	const activeIndex = APP_NAV_DESTINATIONS.findIndex((item) => item.href === activeValue);
	const isMobile = variant === "mobile";

	const router = useRouter();
	const pill = useRef<HTMLSpanElement>(null);
	const [previewIndex, setPreviewIndex] = useState<number | null>(null);
	const [gesture] = useState(() => new DockGesture());

	const displayPosition = Math.max(0, activeIndex);

	function clearPreview() {
		pill.current?.style.removeProperty("--drag-offset");
		setPreviewIndex(null);
	}

	function startDrag(event: ReactPointerEvent<HTMLDivElement>) {
		if (
			!event.isPrimary ||
			event.button !== 0 ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey ||
			event.altKey
		)
			return;
		const link = (event.target as Element).closest("a");
		if (!link) return;
		// Capture on the link so an ordinary tap retains native link behavior.
		link.setPointerCapture(event.pointerId);
		gesture.start(event, event.currentTarget.getBoundingClientRect());
	}

	function cancelDrag(event: ReactPointerEvent<HTMLDivElement>) {
		if (gesture.cancel(event)) clearPreview();
	}

	function moveDrag(event: ReactPointerEvent<HTMLDivElement>) {
		const position = gesture.move(event);
		if (position === undefined) return;
		// Only the transform follows the finger. React updates the labels at cell boundaries.
		pill.current?.style.setProperty("--drag-offset", `${position * 100}%`);
		const next = Math.round(position);
		if (next !== previewIndex) setPreviewIndex(next);
	}

	function endDrag(event: ReactPointerEvent<HTMLDivElement>) {
		const href = gesture.finish(event);
		if (href === undefined) return;
		clearPreview();
		if (!href || href === activeValue) return;
		if (tabWorkspace) tabWorkspace.navigateTab(href);
		else router.push(href);
	}

	return (
		<div
			data-glass-host=""
			className={`ss-dock pointer-events-auto mx-auto w-full rounded-full p-1.5 ${isMobile ? "max-w-lg" : "max-w-2xl"}`}
		>
			<GlassLayer tint={0.9} blur={8} swell={false} pull={false} optics={dockOptics} />
			<div
				onPointerDown={startDrag}
				onPointerMove={moveDrag}
				onPointerUp={endDrag}
				onPointerCancel={cancelDrag}
				onLostPointerCapture={cancelDrag}
				style={{ touchAction: "pan-y" }}
				className="relative isolate grid grid-cols-5 items-center rounded-full"
			>
				<span
					aria-hidden="true"
					ref={pill}
					data-ss-nav-pill=""
					data-dragging={previewIndex !== null || undefined}
					className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-1/5 rounded-full ${activeIndex >= 0 || previewIndex !== null ? "opacity-100" : "opacity-0"}`}
					style={{ transform: `translate3d(${displayPosition * 100}%, 0, 0)` }}
				>
					<span data-glass-host="" className="ss-pill-face block h-full rounded-full">
						<GlassLayer
							material="tinted"
							pull={false}
							swell={false}
							optics={pillOptics}
						/>
					</span>
				</span>
				{APP_NAV_DESTINATIONS.map((item, idx) => {
					const isSelected = activeValue === item.href;
					const isHighlighted = (previewIndex ?? activeIndex) === idx;
					return (
						<Link
							key={item.href}
							href={item.href}
							draggable={false}
							onClick={(event) => {
								if (
									gesture.blocksClick(event.detail) &&
									!event.ctrlKey &&
									!event.metaKey &&
									!event.shiftKey &&
									!event.altKey
								) {
									event.preventDefault();
									return;
								}
								tabWorkspace?.onTabLinkClick(item.href, event);
							}}

							aria-current={isSelected ? "page" : undefined}
							data-highlighted={isHighlighted || undefined}
							className={`ss-dock-link ss-focus relative z-20 flex min-w-0 items-center justify-center rounded-full outline-none select-none ${isMobile ? "min-h-[52px] flex-col gap-1 text-[clamp(0.6875rem,3vw,0.75rem)] font-medium" : "min-h-11 gap-2 px-3 text-sm font-semibold"}`}
						>
							<FontAwesomeIcon
								icon={item.icon}
								className={isMobile ? "relative z-20 text-lg" : "relative z-20 text-sm"}
							/>
							<span className="relative z-20 leading-tight">
								{isMobile ? item.shortLabel : item.label}
							</span>
						</Link>
					);
				})}
			</div>
		</div>
	);
}

export function MobileBottomNavigation() {
	return (
		<nav
			aria-label="Primary mobile navigation"
			className="ss-safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 px-2 pt-2 min-[360px]:px-3 md:hidden"
		>
			<LiquidNavigationDock variant="mobile" />
		</nav>
	);
}
