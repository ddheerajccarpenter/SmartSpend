"use client";

import {
	GlassAccordion,
	GlassAccordionContent,
	GlassAccordionItem,
	GlassAccordionTrigger,
} from "@/components/liquid-glass/glass-accordion";

export function ExpenseGuideAccordion({
	items,
}: {
	items: ReadonlyArray<readonly [string, string]>;
}) {
	return (
		<GlassAccordion variant="tiles" defaultValue={["q0"]} tempo="quick" className="w-full">
			{items.map(([question, answer], idx) => (
				<GlassAccordionItem key={question} value={`q${idx}`}>
					<GlassAccordionTrigger className="font-primary text-sm font-semibold">
						{question}
					</GlassAccordionTrigger>
					<GlassAccordionContent className="text-xs leading-relaxed">
						{answer}
					</GlassAccordionContent>
				</GlassAccordionItem>
			))}
		</GlassAccordion>
	);
}
