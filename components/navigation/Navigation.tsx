"use client";

import { APP_NAV_DESTINATIONS } from "@/lib/tokens";
import { faPlus, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { IconButton, PrimaryButton } from "@/components/ui/Buttons";

type ActiveNavigationPillProps = {
	activeIndex: number;
	totalCount: number;
	bumpKey: string;
	isDragging: boolean;
};

export function ActiveNavigationPill({
	activeIndex,
	totalCount,
	bumpKey,
	isDragging,
}: ActiveNavigationPillProps) {
	if (activeIndex < 0) return null;

	return (
		<div aria-hidden="true" className="pointer-events-none absolute inset-y-1.5 left-1.5 right-1.5">
			<div
				className="h-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
				style={{
					width: `${100 / totalCount}%`,
					transform: `translateX(${activeIndex * 100}%)`,
				}}
			>
				<div
					key={bumpKey}
					className={`h-full w-full rounded-full bg-[var(--accent)] ${
						isDragging ? "scale-95" : "ss-pill-bump"
					}`}
				/>
			</div>
		</div>
	);
}

export function MobileBottomNavigation() {
	const pathname = usePathname();
	const router = useRouter();
	const navRef = useRef<HTMLDivElement>(null);

	const routeIndex = APP_NAV_DESTINATIONS.findIndex((item) => pathname.startsWith(item.href));
	const [dragIndex, setDragIndex] = useState<number | null>(null);
	const dragStateRef = useRef<{
		pointerId: number;
		startX: number;
		isDragging: boolean;
		cancelled: boolean;
	} | null>(null);
	const suppressClickRef = useRef(false);

	const activeIndex = dragIndex ?? (routeIndex >= 0 ? routeIndex : 0);
	const [bumpKey, setBumpKey] = useState(() => pathname);

	useEffect(() => {
		setBumpKey(`${pathname}-${Date.now()}`);
	}, [pathname]);

	const resolveSlotIndex = (clientX: number, clientY: number): number | null => {
		const container = navRef.current;
		if (!container) return null;
		const rect = container.getBoundingClientRect();
		const verticalTolerance = 20;
		if (
			clientY < rect.top - verticalTolerance ||
			clientY > rect.bottom + verticalTolerance ||
			clientX < rect.left - 8 ||
			clientX > rect.right + 8
		) {
			return null;
		}
		const clampedX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
		const index = Math.floor((clampedX / rect.width) * APP_NAV_DESTINATIONS.length);
		return Math.max(0, Math.min(APP_NAV_DESTINATIONS.length - 1, index));
	};

	const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
		if (event.button !== 0 && event.pointerType === "mouse") return;
		dragStateRef.current = {
			pointerId: event.pointerId,
			startX: event.clientX,
			isDragging: false,
			cancelled: false,
		};
		suppressClickRef.current = false;
	};

	const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
		const state = dragStateRef.current;
		if (!state || state.pointerId !== event.pointerId || state.cancelled) return;

		if (!state.isDragging && Math.abs(event.clientX - state.startX) > 10) {
			state.isDragging = true;
			suppressClickRef.current = true;
			event.currentTarget.setPointerCapture?.(event.pointerId);
		}

		if (!state.isDragging) return;

		const nextSlot = resolveSlotIndex(event.clientX, event.clientY);
		if (nextSlot === null) {
			state.cancelled = true;
			setDragIndex(null);
			return;
		}
		setDragIndex(nextSlot);
	};

	const finishPointer = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
		const state = dragStateRef.current;
		if (!state || state.pointerId !== event.pointerId) return;

		if (state.isDragging && !cancelled && !state.cancelled) {
			const finalSlot = resolveSlotIndex(event.clientX, event.clientY);
			if (finalSlot !== null) {
				const destination = APP_NAV_DESTINATIONS[finalSlot];
				if (destination && !pathname.startsWith(destination.href)) {
					router.push(destination.href);
				}
			}
		}

		dragStateRef.current = null;
		setDragIndex(null);
	};

	return (
		<nav
			aria-label="Primary mobile navigation"
			className="ss-divider-top ss-safe-bottom fixed inset-x-0 bottom-0 z-40 bg-[var(--bg)]/95 px-3 pt-2 backdrop-blur-sm md:hidden"
		>
			<div
				ref={navRef}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={(event) => finishPointer(event, false)}
				onPointerCancel={(event) => finishPointer(event, true)}
				style={{ touchAction: "none" }}
				className="relative mx-auto grid max-w-md grid-cols-4 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1.5"
			>
				<ActiveNavigationPill
					activeIndex={routeIndex >= 0 ? activeIndex : -1}
					totalCount={APP_NAV_DESTINATIONS.length}
					bumpKey={bumpKey}
					isDragging={dragIndex !== null}
				/>
				{APP_NAV_DESTINATIONS.map((item, index) => {
					const isSelected = routeIndex >= 0 ? activeIndex === index : false;
					return (
						<Link
							key={item.href}
							href={item.href}
							aria-current={pathname.startsWith(item.href) ? "page" : undefined}
							onClick={(event) => {
								if (suppressClickRef.current) {
									event.preventDefault();
									suppressClickRef.current = false;
								}
							}}
							className={`ss-focus relative z-10 flex min-h-12 flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 text-[10px] font-medium transition-colors duration-150 ${
								isSelected
									? "text-[var(--accent-fg)]"
									: "text-[var(--text-muted)] hover:text-[var(--text)]"
							}`}
						>
							<FontAwesomeIcon icon={item.icon} className="text-sm" />
							<span className="font-primary leading-none">{item.shortLabel}</span>
						</Link>
					);
				})}
			</div>
		</nav>
	);
}

export function DesktopNavigation() {
	const pathname = usePathname();

	return (
		<nav
			aria-label="Primary desktop navigation"
			className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 md:inline-flex"
		>
			{APP_NAV_DESTINATIONS.map((item) => {
				const active = pathname.startsWith(item.href);
				return (
					<Link
						key={item.href}
						href={item.href}
						aria-current={active ? "page" : undefined}
						className={`ss-pressable ss-focus font-primary inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-xs font-semibold ${
							active
								? "bg-[var(--accent)] text-[var(--accent-fg)]"
								: "text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
						}`}
					>
						<FontAwesomeIcon icon={item.icon} className="text-xs" />
						<span>{item.label}</span>
					</Link>
				);
			})}
		</nav>
	);
}

type AppHeaderProps = {
	onQuickAdd?: () => void;
	isPreviewMode?: boolean;
};

export function AppHeader({ onQuickAdd, isPreviewMode = false }: AppHeaderProps) {
	const pathname = usePathname();
	const onSettings = pathname.startsWith("/settings");

	return (
		<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur-sm">
			<div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
				<div className="flex items-center gap-3">
					<Link href="/home" className="ss-focus rounded-full">
						<BrandMark compact />
					</Link>
					{isPreviewMode ? (
						<span className="font-primary hidden rounded-full border border-dashed border-[var(--border-dashed)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-muted)] lg:inline-flex">
							Phase 1 UI Preview
						</span>
					) : null}
				</div>

				<DesktopNavigation />

				<div className="flex items-center gap-2">
					{onQuickAdd ? (
						<PrimaryButton
							size="sm"
							onClick={onQuickAdd}
							aria-label="Quick add expense"
							className="hidden sm:inline-flex"
						>
							<FontAwesomeIcon icon={faPlus} className="text-xs" />
							<span>Add</span>
						</PrimaryButton>
					) : null}
					{onQuickAdd ? (
						<IconButton
							icon={faPlus}
							label="Quick add expense"
							variant="accent"
							size="sm"
							onClick={onQuickAdd}
							className="sm:hidden"
						/>
					) : null}
					<ThemeToggle variant="compact" />
					<Link
						href={onSettings ? "/home" : "/settings"}
						aria-label={onSettings ? "Back to Home" : "Account and Settings"}
						title={onSettings ? "Back to Home" : "Account and Settings"}
						className={`ss-pressable ss-focus font-primary inline-flex min-h-10 items-center gap-2 rounded-full border px-3 text-xs font-semibold ${
							onSettings
								? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
								: "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-2)]"
						}`}
					>
						<FontAwesomeIcon icon={faUser} className="text-xs" />
						<span className="hidden sm:inline">{onSettings ? "Home" : "Account"}</span>
					</Link>
				</div>
			</div>
		</header>
	);
}
