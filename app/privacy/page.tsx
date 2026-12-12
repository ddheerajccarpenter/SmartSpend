import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { GlassButton, GlassCard } from "@/components/liquid-glass";
import { pageMetadata } from "@/lib/site";

export const generateMetadata = () => pageMetadata("/privacy");

export default function Privacy() {
	return (
		<main className="mx-auto max-w-2xl space-y-5 px-4 py-5 sm:px-5 sm:py-12 text-[var(--text)]">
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
					<Link href="/expense-guide">Expense entry guide</Link>
				</GlassButton>
			</div>
			<h1 className="font-display text-3xl sm:text-4xl">Privacy</h1>
			<GlassCard className="space-y-4 rounded-[28px] p-6">
				<section className="space-y-1.5">
					<h2 className="font-primary text-sm font-bold uppercase tracking-wide">
						Account and expense records
					</h2>
					<p className="text-xs leading-relaxed text-[var(--text-muted)]">
						SmartSpend uses secure account sign-in and private encrypted storage to save your
						expenses, budgets, and commitments under your account. You can edit or delete individual
						expenses from Home or Activity.
					</p>
				</section>
				<section className="space-y-1.5 border-t border-[var(--border)] pt-4">
					<h2 className="font-primary text-sm font-bold uppercase tracking-wide">Voice and AI</h2>
					<p className="text-xs leading-relaxed text-[var(--text-muted)]">
						Tapping the microphone requests permission to record up to 30 seconds. SmartSpend sends
						the audio through its server to Google Gemini for transcription. It uses the transcript
						to identify amounts, descriptions and categories. SmartSpend does not keep an audio
						library. For spending insights, the server can send a summary of your records to Gemini.
					</p>
				</section>
				<section className="space-y-1.5 border-t border-[var(--border)] pt-4">
					<h2 className="font-primary text-sm font-bold uppercase tracking-wide">
						Browser storage
					</h2>
					<p className="text-xs leading-relaxed text-[var(--text-muted)]">
						SmartSpend uses browser storage for preferences and session handling. Google Analytics
						and AdSense are currently inactive.
					</p>
				</section>
			</GlassCard>
		</main>
	);
}
