import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { GlassButton } from "@/components/liquid-glass";
import { ExpenseGuideAccordion } from "@/components/public/ExpenseGuideAccordion";
import { pageMetadata } from "@/lib/site";

export const generateMetadata = () => pageMetadata("/expense-guide");

const answers = [
	[
		"How do I record a train ticket by voice?",
		"Open Home, tap Speak an expense and say “454 rupees for a train ticket.” Pause after the amount and purpose. SmartSpend processes the clip and saves your expenses under Transport once confirmed. The microphone also has a stop button.",
	],
	[
		"Can one note contain two expenses?",
		"Yes. Type “84 bus and 45 cab” and press Enter. The two fares appear as separate expenses and add ₹129 to the total for that day. Include an amount for each purchase.",
	],
	[
		"What if I say the wrong amount?",
		"Use Undo immediately after saving to reverse the batch, or edit one expense from Home or Activity. Changing an expense date moves it into the corresponding reporting period.",
	],
	[
		"How much of my monthly budget is available?",
		"Subtract recorded expenses and unpaid commitments from the monthly budget. For example, a ₹10,000 budget with ₹3,000 spent and ₹2,000 reserved leaves ₹5,000 available. Marking a commitment paid moves it from reserved money into recorded spending.",
	],
] as const;

export default function Guide() {
	return (
		<main className="mx-auto max-w-2xl space-y-6 px-4 py-5 sm:px-5 sm:py-12 text-[var(--text)]">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<Link
					href="/"
					aria-label="SmartSpend Home"
					className="ss-focus inline-flex min-h-11 items-center rounded-full max-sm:[&>span>span:last-child]:hidden"
				>
					<BrandMark />
				</Link>
				<GlassButton
					asChild
					material="clear"
					size="sm"
					tempo="quick"
					className="font-primary text-xs"
				>
					<Link href="/privacy">How your data is used</Link>
				</GlassButton>
			</div>
			<h1 className="font-display text-3xl sm:text-4xl">Recording expenses in SmartSpend</h1>
			<ExpenseGuideAccordion items={answers} />
		</main>
	);
}
