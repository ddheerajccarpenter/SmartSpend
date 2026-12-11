import { BrandMark } from "@/components/BrandMark";
import { GlassLayer } from "@/components/liquid-glass";
import { LoadingSkeleton, type SkeletonVariant } from "@/components/ui/States";

export function RouteLoadingShell({ variant = "list" }: { variant?: SkeletonVariant }) {
	return (
		<div className="min-h-dvh w-full min-w-0 text-[var(--text)]">
			<header
				data-glass-host=""
				className="sticky top-0 z-30 border-b border-black/8 bg-white/75 backdrop-blur-md dark:border-white/12 dark:bg-neutral-900/70"
			>
				<GlassLayer material="clear" tint={0.76} blur={8} swell={false} />
				<div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 md:h-16 md:px-8">
					<span className="md:hidden">
						<BrandMark compact showWordmark={false} />
					</span>
					<span className="hidden md:inline-flex">
						<BrandMark />
					</span>
					<div className="flex items-center gap-2">
						<span className="ss-skeleton h-9 w-9 rounded-full md:h-10 md:w-28" />
					</div>
				</div>
			</header>
			<main className="ss-main-mobile-clearance mx-auto w-full min-w-0 max-w-6xl px-4 pt-4 md:px-8 md:pb-28 md:pt-8">
				<LoadingSkeleton variant={variant} rows={4} label="Loading SmartSpend" />
			</main>
		</div>
	);
}
