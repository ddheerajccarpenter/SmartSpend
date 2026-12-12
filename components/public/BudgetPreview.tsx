"use client";

import { GlassButton, GlassCard, GlassLayer } from "@/components/liquid-glass";
import { useState } from "react";
import { faReceipt } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { calculateSafeToSpend } from "@/lib/finance/calculations";
import { formatPaise, parseRupeesToPaise } from "@/lib/finance/money";

const fields = ["Monthly budget", "Already spent", "Unpaid bills"] as const;

export function BudgetPreview() {
	const [values, setValues] = useState(["", "", ""]);
	const amounts = values.map((value, i) =>
		!value.trim() && i > 0 ? 0 : parseRupeesToPaise(value, { allowZero: true }),
	);
	const invalid = amounts.map((amount, i) => amount === null && !!values[i].trim());
	const { safeToSpendMinor, state } = calculateSafeToSpend({
		monthlyBudgetMinor: invalid.some(Boolean) ? null : amounts[0],
		monthlyExpenseTotalMinor: amounts[1] ?? 0,
		unpaidCommitmentTotalMinor: amounts[2] ?? 0,
	});
	return (
		<GlassCard
			role="region"
			aria-label="Monthly budget preview"
			className="ss-receipt mx-auto w-full max-w-md rounded-3xl p-4 sm:p-7"
		>
			<div className="ss-divider-bottom flex items-center justify-between gap-2 pb-4">
				<h2 className="font-primary flex items-center gap-2 text-base min-[380px]:text-lg font-semibold tracking-tight">
					<FontAwesomeIcon icon={faReceipt} />
					Try your budget
				</h2>
				<GlassButton
					size="sm"
					tempo="quick"
					type="button"
					disabled={!values.some(Boolean)}
					onClick={() => setValues(["", "", ""])}
					className="!px-3 disabled:invisible"
				>
					Clear
				</GlassButton>
			</div>
			<div className="grid gap-2 py-4">
				{fields.map((label, i) => (
					<label
						key={label}
						className="grid grid-cols-[1fr_minmax(0,45%)] items-center gap-x-2 text-sm font-medium"
					>
						{label}
						<span
							data-glass-host=""
							className="ss-surface-secondary flex min-h-11 items-center gap-1 rounded-xl px-3 focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-[var(--focus-ring)]"
						>
							<GlassLayer swell={false} tint={0.55} />
							<span aria-hidden className="text-[var(--text-muted)]">
								₹
							</span>
							<input
								inputMode="decimal"
								autoComplete="off"
								placeholder="—"
								maxLength={18}
								aria-invalid={invalid[i] || undefined}
								value={values[i]}
								onChange={(event) =>
									setValues(values.map((v, j) => (i === j ? event.target.value : v)))
								}
								className="tabular-nums min-w-0 flex-1 bg-transparent text-right text-base outline-none"
							/>
						</span>
						{invalid[i] && (
							<span role="alert" className="col-span-full mt-1 text-xs text-[var(--danger)]">
								Enter a valid rupee amount.
							</span>
						)}
					</label>
				))}
			</div>
			<output className="ss-divider-top flex flex-wrap items-center justify-between gap-2 pt-5 font-semibold">
				{state === "over-budget" ? "Over budget" : "Safe to spend"}
				<span
					className={`tabular-nums text-2xl tracking-tight [overflow-wrap:anywhere] ${state === "over-budget" ? "text-[var(--danger)]" : ""}`}
				>
					{safeToSpendMinor === null ? "—" : formatPaise(Math.abs(safeToSpendMinor))}
				</span>
			</output>
			<p className="mt-3 text-[13px] text-[var(--text-muted)]">
				This preview doesn’t save your amounts.
			</p>
		</GlassCard>
	);
}
