"use client";

import { useTabWorkspace } from "@/lib/navigation/tab-context";
import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GlassCard, GlassLens } from "@/components/liquid-glass";

export function LiquidNavigationDock({ variant }: { variant: "mobile" | "desktop" }) {
	const nextPathname = usePathname();
	const tabWorkspace = useTabWorkspace();
	const pathname = tabWorkspace?.pathname ?? nextPathname;
	const activeDestination = APP_NAV_DESTINATIONS.find((item) => pathname.startsWith(item.href));
	const activeValue = activeDestination?.href ?? null;
	const activeIndex = APP_NAV_DESTINATIONS.findIndex((item) => item.href === activeValue);
	const isMobile = variant === "mobile";

	const [pillIndex, setPillIndex] = useState<number>(() => (activeIndex >= 0 ? activeIndex : 0));
	const [animateSlide, setAnimateSlide] = useState(false);
	const hadSelectionRef = useRef(activeIndex >= 0);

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
				role="tablist"
				aria-label={isMobile ? "Primary mobile tabs" : "Primary desktop tabs"}
				data-glass-host=""
				className="relative isolate grid grid-cols-5 items-center rounded-full"
			>
				<GlassLens value={activeValue} orientation="horizontal" />
				<span
					aria-hidden="true"
					data-ss-nav-pill=""
					className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1/5 rounded-full bg-[var(--accent)] shadow-sm motion-reduce:transition-none [[data-glass-moving]_&]:opacity-0"
					style={{
						opacity: hasActiveTab ? 1 : 0,
						transform: `translate3d(${pillIndex * 100}%, 0, 0)`,
						transition: animateSlide
							? "transform 340ms cubic-bezier(0.22, 1.08, 0.36, 1), opacity 180ms ease"
							: "opacity 180ms ease",
					}}
				/>
				{APP_NAV_DESTINATIONS.map((item) => {
					const isSelected = activeValue === item.href;
					return (
						<Link
							key={item.href}
							href={item.href}
							draggable={false}
							onClick={(event) => tabWorkspace?.onTabLinkClick(item.href, event)}
							role="tab"
							aria-selected={isSelected}
							aria-current={isSelected ? "page" : undefined}
							className={
								isMobile
									? `group ss-focus relative z-20 flex min-h-12 flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 text-[11px] font-medium outline-none select-none transition-[color,transform] duration-200 active:scale-[0.97] [[data-glass-moving]_&]:transition-none ${
											isSelected
												? "text-[var(--accent-fg)] [[data-glass-traveling]_&]:text-[var(--text-muted)]"
												: "text-[var(--text-muted)] hover:text-[var(--text)]"
										}`
									: `group ss-focus font-primary relative z-20 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold outline-none select-none transition-[color,transform] duration-200 active:scale-[0.97] [[data-glass-moving]_&]:transition-none ${
											isSelected
												? "text-[var(--accent-fg)] [[data-glass-traveling]_&]:text-[var(--text-muted)]"
												: "text-[var(--text-muted)] hover:text-[var(--text)]"
										}`
							}
						>
							{isSelected ? (
								<span
									aria-hidden="true"
									data-glass-highlight=""
									className="pointer-events-none absolute inset-0 rounded-full bg-[var(--accent)] opacity-0"
								/>
							) : null}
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
