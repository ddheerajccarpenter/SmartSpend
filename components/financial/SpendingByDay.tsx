import { useFinance } from "@/lib/finance/client-context";
import { formatPaise } from "@/lib/finance/money";
export function SpendingByDay() {
	const { summary } = useFinance();
	const days = new Map<string, number>();
	for (const row of summary?.monthExpenses ?? [])
		days.set(row.expense_date, (days.get(row.expense_date) ?? 0) + row.amount_minor);
	const max = Math.max(1, ...days.values());
	return (
		<section className="ss-surface rounded-2xl p-4">
			<h2 className="font-display">Spending by day</h2>
			{days.size === 0 ? (
				<p>No expenses this month.</p>
			) : (
				Array.from(days)
					.reverse()
					.map(([day, total]) => (
						<div
							key={day}
							className="mt-2 grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-2 text-xs"
						>
							<time>{day}</time>
							<div
								className="h-2 rounded-full bg-[var(--accent)] transition-[width] duration-300 ease-[var(--ease-tactile)]"
								style={{ width: (100 * total) / max + "%" }}
							/>
							<span>{formatPaise(total)}</span>
						</div>
					))
			)}
		</section>
	);
}
