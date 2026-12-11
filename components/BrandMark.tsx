import { faWallet } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { GlassLayer } from "@/components/liquid-glass";

type BrandMarkProps = {
	showWordmark?: boolean;
	compact?: boolean;
};

export function BrandMark({ showWordmark = true, compact = false }: BrandMarkProps) {
	return (
		<span className="inline-flex items-center gap-2.5">
			<span
				aria-hidden="true"
				data-glass-host=""
				className={`inline-flex items-center justify-center rounded-full border border-black/10 bg-white/75 text-[var(--text)] shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 ${
					compact ? "h-8 w-8 text-xs" : "h-9 w-9 text-sm"
				}`}
			>
				<GlassLayer material="clear" tint={0.68} blur={3} swell={false} />
				<FontAwesomeIcon icon={faWallet} />
			</span>
			{showWordmark ? (
				<span
					className={`font-primary font-bold tracking-wider text-[var(--text)] ${
						compact ? "text-xs sm:text-sm" : "text-xs sm:text-base"
					}`}
				>
					SmartSpend
				</span>
			) : null}
		</span>
	);
}
