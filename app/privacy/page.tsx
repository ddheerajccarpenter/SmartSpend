import { pageMetadata } from "@/lib/site";
export const generateMetadata = () => pageMetadata("/privacy");
export default function Privacy() {
	return (
		<main className="mx-auto max-w-2xl space-y-5 px-5 py-12">
			<a href="/">SmartSpend</a>
			<h1 className="font-display text-4xl">Privacy</h1>
			<h2 className="text-xl font-semibold">Account and expense records</h2>
			<p>
				SmartSpend uses secure account sign-in and private encrypted storage to save your expenses,
				budgets, and commitments under your account. You can edit or delete individual expenses from
				Home or Activity.
			</p>
			<h2 className="text-xl font-semibold">Voice and AI</h2>
			<p>
				Tapping the microphone requests permission to record up to 30 seconds. SmartSpend sends the
				audio through its server to Google Gemini for transcription. It uses the transcript to
				identify amounts, descriptions and categories. SmartSpend does not keep an audio library.
				For spending insights, the server can send a summary of your records to Gemini.
			</p>
			<h2 className="text-xl font-semibold">Browser storage</h2>
			<p>
				SmartSpend uses browser storage for preferences and session handling. Google Analytics and
				AdSense are currently inactive.
			</p>
			<a href="/expense-guide" className="underline">
				Expense entry guide
			</a>
		</main>
	);
}
