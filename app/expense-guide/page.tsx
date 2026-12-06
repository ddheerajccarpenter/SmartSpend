import { pageMetadata } from "@/lib/site";
export const generateMetadata = () => pageMetadata("/expense-guide");
const answers = [
	[
		"How do I record a train ticket by voice?",
		"Open Home, tap Speak an expense and say “454 rupees for a train ticket.” Pause after the amount and purpose. SmartSpend sends the clip to Gemini and adds a clear fare under Transport once the database confirms the save. The microphone also has a stop button.",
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
];
export default function Guide() {
	return (
		<main className="mx-auto max-w-2xl space-y-7 px-5 py-12">
			<a href="/">SmartSpend</a>
			<h1 className="font-display text-4xl">Recording expenses in SmartSpend</h1>
			{answers.map(([q, a]) => (
				<section key={q}>
					<h2 className="mb-2 text-xl font-semibold">{q}</h2>
					<p>{a}</p>
				</section>
			))}
			<a href="/privacy" className="underline">
				How your data is used
			</a>
		</main>
	);
}
