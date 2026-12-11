"use client";

import { useTabWorkspace } from "@/lib/navigation/tab-context";
import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { GlassCard } from "@/components/liquid-glass";

const TAB_COUNT = APP_NAV_DESTINATIONS.length;

function clampIndex(value: number): number {
	return Math.max(0, Math.min(TAB_COUNT - 1, value));
}

export function LiquidNavigationDock({ variant }: { variant: "mobile" | "desktop" }) {
	const nextPathname = usePathname();
	const tabWorkspace = useTabWorkspace();
	const pathname = tabWorkspace?.pathname ?? nextPathname;
	const activeDestination = APP_NAV_DESTINATIONS.find((item) => pathname.startsWith(item.href));
	const activeValue = activeDestination?.href ?? null;
	const activeIndex = APP_NAV_DESTINATIONS.findIndex((item) => item.href === activeValue);
	const isMobile = variant === "mobile";

	const tabListRef = useRef<HTMLDivElement>(null);
	const [pillIndex, setPillIndex] = useState<number>(() => (activeIndex >= 0 ? activeIndex : 0));
	const [animateSlide, setAnimateSlide] = useState(false);
	const [dragPosition, setDragPosition] = useState<number | null>(null);
	const hadSelectionRef = useRef(activeIndex >= 0);

	const dragRef = useRef<{
		pointerId: number;
		startX: number;
		moved: boolean;
		width: number;
		left: number;
	} | null>(null);
	const suppressClickRef = useRef(false);

	useEffect(() => {
		if (activeIndex >= 0) {
			setAnimateSlide(hadSelectionRef.current);
			setPillIndex(activeIndex);
			hadSelectionRef.current = true;
		} else {
			hadSelectionRef.current = false;
			setAnimateSlide(false);
		}
	}, [activeIndex]);

	const hasActiveTab = activeIndex >= 0;
	const isDragging = dragPosition !== null;
	const displayPosition = dragPosition ?? pillIndex;
	const previewIndex = dragPosition !== null ? clampIndex(Math.round(dragPosition)) : activeIndex;

	const positionToIndex = (clientX: number, rectLeft: number, rectWidth: number) => {
		const tabWidth = Math.max(1, rectWidth / TAB_COUNT);
		const raw = (clientX - rectLeft - tabWidth / 2) / tabWidth;
		return clampIndex(raw);
	};

	const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 || dragRef.current) return;
		const list = tabListRef.current;
		if (!list) return;
		const rect = list.getBoundingClientRect();
		if (rect.width <= 0) return;
		dragRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			moved: false,
			width: rect.width,
			left: rect.left,
		};
	};

	useEffect(() => {
		const handlePointerMove = (event: globalThis.PointerEvent) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			if (!drag.moved && Math.abs(event.clientX - drag.startX) < 10) return;
			drag.moved = true;
			setAnimateSlide(false);
			setDragPosition(positionToIndex(event.clientX, drag.left, drag.width));
		};

		const handlePointerEnd = (event: globalThis.PointerEvent) => {
			const drag = dragRef.current;
			if (!drag || event.pointerId !== drag.pointerId) return;
			const wasMoved = drag.moved;
			const finalPos = positionToIndex(event.clientX, drag.left, drag.width);
			dragRef.current = null;

			if (!wasMoved) {
				setDragPosition(null);
				return;
			}

			suppressClickRef.current = true;
			window.setTimeout(() => {
				suppressClickRef.current = false;
			}, 80);

			const targetIndex = clampIndex(Math.round(finalPos));
			const targetHref = APP_NAV_DESTINATIONS[targetIndex]?.href;
			setAnimateSlide(true);
			setDragPosition(null);
			setPillIndex(targetIndex);
			if (targetHref && targetHref !== pathname) {
				if (tabWorkspace) {
					tabWorkspace.navigateTab(targetHref);
				} else {
					const link = tabListRef.current?.querySelector<HTMLAnchorElement>(
						`a[href="${targetHref}"]`,
					);
					link?.click();
				}
			}
		};

		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerEnd);
		window.addEventListener("pointercancel", handlePointerEnd);
		return () => {
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerEnd);
			window.removeEventListener("pointercancel", handlePointerEnd);
		};
	}, [pathname, tabWorkspace]);

	return (
		<GlassCard
			blur={isMobile ? 0 : 5}
			tint={0.78}
			className={
				isMobile
					? "mx-auto w-full max-w-lg rounded-full p-1.5"
					: "pointer-events-auto w-full max-w-2xl rounded-full p-1.5"
			}
		>
			<div
				ref={tabListRef}
				role="tablist"
				aria-label={isMobile ? "Primary mobile tabs" : "Primary desktop tabs"}
				onPointerDown={handlePointerDown}
				style={{ touchAction: "pan-y" }}
				className="relative isolate grid grid-cols-5 items-center rounded-full"
			>
				<span
					aria-hidden="true"
					data-ss-nav-pill=""
					className={`pointer-events-none absolute inset-y-0 left-0 z-10 w-1/5 rounded-full bg-[var(--accent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_2px_10px_rgba(0,0,0,0.12)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_2px_12px_rgba(0,0,0,0.35)] motion-reduce:transition-none ${
						hasActiveTab || isDragging ? "opacity-100" : "opacity-0"
					}`}
					style={{
						transform: `translate3d(${displayPosition * 100}%, 0, 0)${isDragging ? " scale(1.03, 1.05)" : ""}`,
						transition: isDragging
							? "none"
							: animateSlide
								? "transform 340ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 180ms ease"
								: "opacity 180ms ease",
					}}
				/>
				{APP_NAV_DESTINATIONS.map((item, idx) => {
					const isSelected = activeValue === item.href;
					const isHighlighted = isDragging ? previewIndex === idx : isSelected;
					return (
						<Link
							key={item.href}
							href={item.href}
							draggable={false}
							onClick={(event) => {
								if (suppressClickRef.current) {
									event.preventDefault();
									return;
								}
								tabWorkspace?.onTabLinkClick(item.href, event);
							}}
							role="tab"
							aria-selected={isSelected}
							aria-current={isSelected ? "page" : undefined}
							className={
								isMobile
									? `group ss-focus relative z-20 flex min-h-12 flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 text-[11px] font-medium outline-none select-none transition-[color,transform] duration-200 active:scale-[0.97] ${
											isHighlighted
												? "text-[var(--accent-fg)]"
												: "text-[var(--text-muted)] hover:text-[var(--text)]"
										}`
									: `group ss-focus font-primary relative z-20 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold outline-none select-none transition-[color,transform] duration-200 active:scale-[0.97] ${
											isHighlighted
												? "text-[var(--accent-fg)]"
												: "text-[var(--text-muted)] hover:text-[var(--text)]"
										}`
							}
						>
							<FontAwesomeIcon
								icon={item.icon}
								className={isMobile ? "relative z-20 text-sm" : "relative z-20 text-xs"}
							/>
							<span className="font-primary relative z-20 leading-none">
								{isMobile ? item.shortLabel : item.label}
							</span>
						</Link>
					);
				})}
			</div>
		</GlassCard>
	);
}

export function MobileBottomNavigation() {
	return (
		<nav
			aria-label="Primary mobile navigation"
			className="ss-safe-bottom pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pt-2 md:hidden"
		>
			<div className="pointer-events-auto">
				<LiquidNavigationDock variant="mobile" />
			</div>
		</nav>
	);
}
