"use client";

import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { GlassCard, GlassLens } from "@/components/liquid-glass";

export function LiquidNavigationDock({ variant }: { variant: "mobile" | "desktop" }) {
	const pathname = usePathname();
	const activeDestination = APP_NAV_DESTINATIONS.find((item) => pathname.startsWith(item.href));
	const activeValue = activeDestination?.href ?? null;
	const isMobile = variant === "mobile";

	return (
		<GlassCard
			live
			blur={6}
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
				className="relative isolate grid grid-cols-5 items-center"
			>
				<GlassLens value={activeValue} orientation="horizontal" />
				{APP_NAV_DESTINATIONS.map((item) => {
					const isSelected = activeValue === item.href;
					return (
						<Link
							key={item.href}
							href={item.href}
							role="tab"
							aria-selected={isSelected}
							aria-current={isSelected ? "page" : undefined}
							className={
								isMobile
									? `group ss-focus relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 text-[10px] font-medium outline-none select-none transition-colors duration-200 [[data-glass-moving]_&]:transition-none ${
											isSelected
												? "text-[var(--accent-fg)] [[data-glass-traveling]_&]:text-[var(--text-muted)]"
												: "text-[var(--text-muted)] hover:text-[var(--text)]"
										}`
									: `group ss-focus font-primary relative inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold outline-none select-none transition-colors duration-200 [[data-glass-moving]_&]:transition-none ${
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
									className="absolute inset-0 rounded-full bg-[var(--accent)] [[data-glass-moving]_&]:opacity-0"
								/>
							) : null}
							<FontAwesomeIcon
								icon={item.icon}
								className={
									isMobile
										? `relative z-20 text-sm transition-transform duration-150 ${
												isSelected ? "scale-105" : "group-hover:-translate-y-0.5"
											}`
										: `relative z-20 text-xs transition-transform duration-150 ${
												isSelected ? "scale-110" : "group-hover:-translate-y-0.5"
											}`
								}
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
