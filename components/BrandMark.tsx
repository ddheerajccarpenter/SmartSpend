import { faWallet } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

type BrandMarkProps = {
	showWordmark?: boolean;
	compact?: boolean;
};

export function BrandMark({ showWordmark = true, compact = false }: BrandMarkProps) {
	return (
		<span className="inline-flex items-center gap-2.5">
			<span
				aria-hidden="true"
				className={`inline-flex items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] ${
					compact ? "h-8 w-8 text-xs" : "h-9 w-9 text-sm"
				}`}
			>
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
