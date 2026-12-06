import { expect, it } from "vite-plus/test";
import { renderToStaticMarkup } from "react-dom/server";
import { BudgetProgress } from "@/components/financial/FinancialDisplay";
it.each([
	[null, "Not set", null],
	[79.99, "Within budget", "#39865c"],
	[80, "Near limit", "#ac861c"],
	[99.99, "Near limit", "#ac861c"],
	[100, "Limit reached", "#c44545"],
	[116, "Limit reached", "#c44545"],
] as const)("renders cap usage %s", (percent, label, color) => {
	const html = renderToStaticMarkup(
		<BudgetProgress label="Spent and reserved" percent={percent} />,
	);
	expect(html).toContain(label);
	if (color) {
		expect(html).toContain(color);
		expect(html).toContain(`width:${Math.min(percent!, 100)}%`);
	} else expect(html).not.toContain("Within budget");
});
