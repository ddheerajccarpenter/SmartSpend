import { BrandMark } from "@/components/BrandMark";
import { LoadingSkeleton, type SkeletonVariant } from "@/components/ui/States";

export function RouteLoadingShell({ variant = "list" }: { variant?: SkeletonVariant }) {
	return (
		<div className="flex min-h-dvh w-full min-w-0 flex-col text-[var(--text)]">
			<header className="ss-divider-bottom sticky top-0 z-30 bg-[var(--bg)]">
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
			<main className="ss-main-mobile-clearance mx-auto flex w-full min-w-0 max-w-6xl flex-1 flex-col items-center px-4 pt-4 md:px-8 md:pb-28 md:pt-8">
				<div className="my-auto w-full min-w-0">
					<LoadingSkeleton variant={variant} rows={4} label="Loading SmartSpend" />
				</div>
			</main>
		</div>
	);
}
