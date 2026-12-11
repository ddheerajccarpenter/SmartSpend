"use client";

import { faDownload, faEye, faImage } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { DistortionWave } from "distortion-waves";
import { useCallback, useMemo, useRef, useState } from "react";
import { GlassCard } from "@/components/liquid-glass";
import { PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { EmptyState } from "@/components/ui/States";
import { useFinance } from "@/lib/finance/client-context";
import { formatMonthLabel, getMonthDateRange } from "@/lib/finance/dates";
import { formatPaise } from "@/lib/finance/money";
import { useGlassPerf } from "@/lib/glass-perf";
import { useTheme } from "@/lib/theme";

function drawRoundedRect(
	ctx: CanvasRenderingContext2D,
	x: number,
	y: number,
	w: number,
	h: number,
	r: number,
) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.closePath();
}

export function MonthlyRecapCard() {
	const { summary, periodMonth } = useFinance();
	const { resolvedTheme } = useTheme();
	const { lowGpu } = useGlassPerf();
	const [previewUrl, setPreviewUrl] = useState<string | null>(null);
	const [showPreview, setShowPreview] = useState(false);
	const previewSourceRef = useRef<HTMLSpanElement>(null);

	const currency = summary?.profile.currency ?? "INR";
	const monthLabel = formatMonthLabel(periodMonth);
	const monthExpenses = summary?.monthExpenses ?? [];
	const totalSpent = summary?.monthlyExpenseTotalMinor ?? 0;
	const categories = summary?.categoryBreakdown.items ?? [];

	const dailyStats = useMemo(() => {
		const { daysInMonth } = getMonthDateRange(periodMonth);
		const dayTotals = Array.from({ length: daysInMonth }, () => 0);
		const byDate = new Map<string, number>();

		for (const row of monthExpenses) {
			byDate.set(row.expense_date, (byDate.get(row.expense_date) ?? 0) + row.amount_minor);
			const dayIdx = Number.parseInt(row.expense_date.slice(8, 10), 10) - 1;
			if (dayIdx >= 0 && dayIdx < daysInMonth) {
				dayTotals[dayIdx] += row.amount_minor;
			}
		}

		let peakDay = "";
		let peakMinor = 0;
		for (const [date, minor] of byDate.entries()) {
			if (minor > peakMinor) {
				peakMinor = minor;
				peakDay = date;
			}
		}

		const maxDaily = Math.max(1, ...dayTotals);
		return {
			daysInMonth,
			dayTotals,
			maxDaily,
			activeDays: byDate.size,
			peakDay,
			peakMinor,
		};
	}, [monthExpenses, periodMonth]);

	const renderRecapCanvas = useCallback((): string | null => {
		if (typeof document === "undefined" || monthExpenses.length === 0) return null;

		const width = 1080;
		const height = 1350;
		const canvas = document.createElement("canvas");
		canvas.width = width;
		canvas.height = height;
		const ctx = canvas.getContext("2d");
		if (!ctx) return null;

		const isDark = resolvedTheme === "dark";
		const bg = isDark ? "#090909" : "#FAFAF8";
		const surface = isDark ? "#151515" : "#FFFFFF";
		const surface2 = isDark ? "#1D1D1D" : "#F1F1EE";
		const text = isDark ? "#F5F5F2" : "#171717";
		const muted = isDark ? "#A1A1A1" : "#686868";
		const border = isDark ? "#303030" : "#E6E6E1";

		// Background
		ctx.fillStyle = bg;
		ctx.fillRect(0, 0, width, height);

		// Outer card container
		drawRoundedRect(ctx, 56, 56, width - 112, height - 112, 42);
		ctx.fillStyle = surface;
		ctx.fill();
		ctx.lineWidth = 2;
		ctx.strokeStyle = border;
		ctx.stroke();

		// Header
		ctx.fillStyle = muted;
		ctx.font = "700 24px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText("SmartSpend · Monthly recap", 104, 134);

		ctx.fillStyle = text;
		ctx.font = "700 54px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText(monthLabel, 104, 200);

		// Hero spent box
		drawRoundedRect(ctx, 104, 240, width - 208, 195, 28);
		ctx.fillStyle = surface2;
		ctx.fill();
		ctx.strokeStyle = border;
		ctx.stroke();

		ctx.fillStyle = muted;
		ctx.font = "600 22px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText("Total spent", 140, 294);

		ctx.fillStyle = text;
		ctx.font = "700 72px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText(formatPaise(totalSpent, currency), 140, 375);

		const budgetLine =
			summary?.budget && summary.safeToSpend.safeToSpendMinor !== null
				? `Budget ${formatPaise(Number(summary.budget.amount_minor), currency)} · Safe-to-Spend ${formatPaise(summary.safeToSpend.safeToSpendMinor, currency)}`
				: `${monthExpenses.length} expense(s) recorded across ${dailyStats.activeDays} day(s)`;
		ctx.fillStyle = muted;
		ctx.font = "500 22px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText(budgetLine, 140, 415);

		// 3 mini stat boxes
		const statW = (width - 208 - 32) / 3;
		const stats = [
			{ label: "Expenses", value: String(monthExpenses.length) },
			{ label: "Active days", value: `${dailyStats.activeDays}/${dailyStats.daysInMonth}` },
			{
				label: "Peak day",
				value: dailyStats.peakDay ? formatPaise(dailyStats.peakMinor, currency) : "—",
			},
		];
		stats.forEach((st, idx) => {
			const sx = 104 + idx * (statW + 16);
			drawRoundedRect(ctx, sx, 462, statW, 122, 24);
			ctx.fillStyle = surface;
			ctx.fill();
			ctx.strokeStyle = border;
			ctx.stroke();

			ctx.fillStyle = muted;
			ctx.font = "600 18px 'Avenir Next', system-ui, sans-serif";
			ctx.fillText(st.label, sx + 24, 504);

			ctx.fillStyle = text;
			ctx.font = "700 34px 'Avenir Next', system-ui, sans-serif";
			ctx.fillText(st.value, sx + 24, 554);
		});

		// Daily rhythm graphical chart
		ctx.fillStyle = muted;
		ctx.font = "700 22px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText("Day-to-day rhythm", 104, 646);

		drawRoundedRect(ctx, 104, 670, width - 208, 220, 26);
		ctx.fillStyle = surface2;
		ctx.fill();
		ctx.strokeStyle = border;
		ctx.stroke();

		const chartPadX = 132;
		const chartW = width - 264;
		const barSlot = chartW / dailyStats.daysInMonth;
		const barW = Math.max(8, barSlot * 0.62);
		dailyStats.dayTotals.forEach((amt, idx) => {
			const h = amt > 0 ? Math.max(14, Math.round((amt / dailyStats.maxDaily) * 145)) : 6;
			const bx = chartPadX + idx * barSlot;
			const by = 855 - h;
			drawRoundedRect(ctx, bx, by, barW, h, 4);
			ctx.fillStyle = amt > 0 ? text : border;
			ctx.fill();
		});

		// Top categories bars
		ctx.fillStyle = muted;
		ctx.font = "700 22px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText("Top categories", 104, 948);

		const topCats = categories.slice(0, 4);
		topCats.forEach((cat, idx) => {
			const cy = 978 + idx * 72;
			ctx.fillStyle = text;
			ctx.font = "600 24px 'Avenir Next', system-ui, sans-serif";
			ctx.fillText(cat.category, 104, cy + 24);

			const amtText = `${formatPaise(cat.amountMinor, currency)} (${cat.sharePercent}%)`;
			ctx.fillStyle = muted;
			ctx.font = "600 22px 'Avenir Next', system-ui, sans-serif";
			const m = ctx.measureText(amtText);
			ctx.fillText(amtText, width - 104 - m.width, cy + 24);

			drawRoundedRect(ctx, 104, cy + 38, width - 208, 16, 8);
			ctx.fillStyle = surface2;
			ctx.fill();

			const fillW = Math.max(
				18,
				Math.round(((width - 208) * Math.min(100, cat.sharePercent)) / 100),
			);
			drawRoundedRect(ctx, 104, cy + 38, fillW, 16, 8);
			ctx.fillStyle = text;
			ctx.fill();
		});

		ctx.fillStyle = muted;
		ctx.font = "500 18px 'Avenir Next', system-ui, sans-serif";
		ctx.fillText("Generated from your SmartSpend ledger", 104, height - 86);

		return canvas.toDataURL("image/png");
	}, [
		categories,
		currency,
		dailyStats,
		monthExpenses.length,
		monthLabel,
		resolvedTheme,
		summary?.budget,
		summary?.safeToSpend.safeToSpendMinor,
		totalSpent,
	]);

	const handleDownloadImage = () => {
		const dataUrl = renderRecapCanvas();
		if (!dataUrl || typeof document === "undefined") return;
		setPreviewUrl(dataUrl);
		const a = document.createElement("a");
		a.href = dataUrl;
		a.download = `smartspend-recap-${periodMonth.slice(0, 7)}.png`;
		document.body.appendChild(a);
		a.click();
		a.remove();
	};

	const handleTogglePreview = () => {
		if (!showPreview) {
			const dataUrl = renderRecapCanvas();
			if (dataUrl) setPreviewUrl(dataUrl);
		}
		setShowPreview((v) => !v);
	};

	if (monthExpenses.length === 0) {
		return (
			<GlassCard className="w-full min-w-0 rounded-[28px] p-4 sm:p-5">
				<div className="mb-3 border-b border-[var(--border)] pb-3">
					<h2 className="font-primary text-sm font-semibold text-[var(--text)]">Monthly recap</h2>
					<p className="mt-0.5 text-xs text-[var(--text-muted)]">{monthLabel}</p>
				</div>
				<EmptyState
					icon={faImage}
					title="No monthly recap yet"
					description="Record expenses this month to generate your monthly recap and summary image."
				/>
			</GlassCard>
		);
	}

	const renderHeader = (interactive: boolean) => (
		<div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] bg-[var(--surface)] px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
			<div className="min-w-0">
				<h2 className="font-primary text-sm font-semibold text-[var(--text)]">Monthly recap</h2>
				<p className="mt-0.5 text-xs text-[var(--text-muted)]">{monthLabel} · Graphical summary</p>
			</div>
			<div className="flex flex-wrap items-center gap-1.5">
				<span ref={interactive ? previewSourceRef : undefined} className="inline-flex shrink-0">
					<SecondaryButton size="sm" onClick={interactive ? handleTogglePreview : undefined}>
						<FontAwesomeIcon icon={faEye} className="text-xs" />
						<span>{showPreview ? "Hide card" : "Preview"}</span>
					</SecondaryButton>
				</span>
				<PrimaryButton size="sm" onClick={interactive ? handleDownloadImage : undefined}>
					<FontAwesomeIcon icon={faDownload} className="text-xs" />
					<span>Save image</span>
				</PrimaryButton>
			</div>
		</div>
	);

	return (
		<GlassCard className="w-full min-w-0 overflow-hidden rounded-[28px] !p-0">
			<DistortionWave
				revealed={Boolean(showPreview && previewUrl)}
				type="center"
				source={previewSourceRef}
				palette="colorful"
				prewarm={!lowGpu}
				reducedMotion={lowGpu ? "always" : "system"}
				style={{ borderRadius: 28, overflow: "hidden" }}
				overlay={renderHeader(true)}
				revealedContent={
					<div className="flex h-full min-w-0 flex-col bg-[var(--surface)]">
						<div aria-hidden="true" className="invisible pointer-events-none select-none">
							{renderHeader(false)}
						</div>
						<div className="flex flex-1 flex-col items-center justify-center p-4 sm:p-5">
							<p className="font-primary mb-3 text-xs font-medium text-[var(--text-muted)]">
								Shareable recap image preview (PNG)
							</p>
							{previewUrl ? (
								<img
									src={previewUrl}
									alt={`Monthly spending recap for ${monthLabel}`}
									className="mx-auto w-full max-w-xs rounded-2xl border border-[var(--border)]"
								/>
							) : null}
						</div>
					</div>
				}
			>
				<div className="flex h-full min-w-0 flex-col bg-[var(--surface)]">
					<div aria-hidden="true" className="invisible pointer-events-none select-none">
						{renderHeader(false)}
					</div>
					<div className="p-4 sm:p-5">
						<div className="grid grid-cols-3 gap-2">
							<div className="ss-surface-secondary min-w-0 rounded-2xl p-3">
								<p className="font-primary truncate text-[11px] font-medium text-[var(--text-muted)]">
									Transactions
								</p>
								<p className="font-display tabular-nums mt-1 text-lg font-bold text-[var(--text)]">
									{monthExpenses.length}
								</p>
							</div>
							<div className="ss-surface-secondary min-w-0 rounded-2xl p-3">
								<p className="font-primary truncate text-[11px] font-medium text-[var(--text-muted)]">
									Active days
								</p>
								<p className="font-display tabular-nums mt-1 text-lg font-bold text-[var(--text)]">
									{dailyStats.activeDays}/{dailyStats.daysInMonth}
								</p>
							</div>
							<div className="ss-surface-secondary min-w-0 rounded-2xl p-3">
								<p className="font-primary truncate text-[11px] font-medium text-[var(--text-muted)]">
									Peak day
								</p>
								<p className="font-display tabular-nums mt-1 truncate text-lg font-bold text-[var(--text)]">
									{dailyStats.peakDay ? formatPaise(dailyStats.peakMinor, currency) : "—"}
								</p>
							</div>
						</div>

						<div className="ss-surface-secondary mt-3 rounded-2xl p-3.5">
							<div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
								<span className="font-primary font-semibold">Day-to-day rhythm</span>
								<span className="tabular-nums">Days 1–{dailyStats.daysInMonth}</span>
							</div>
							<div
								aria-label="Daily spending sparkline for the month"
								className="flex h-16 items-end gap-[2px]"
							>
								{dailyStats.dayTotals.map((amt, idx) => {
									const pct =
										amt > 0 ? Math.max(12, Math.round((amt / dailyStats.maxDaily) * 100)) : 6;
									return (
										<div
											key={idx}
											title={`Day ${idx + 1}: ${formatPaise(amt, currency)}`}
											className={`min-w-0 flex-1 rounded-t-sm transition-[height] duration-300 ${
												amt > 0 ? "bg-[var(--accent)]" : "bg-[var(--border)]"
											}`}
											style={{ height: `${pct}%` }}
										/>
									);
								})}
							</div>
						</div>
					</div>
				</div>
			</DistortionWave>
		</GlassCard>
	);
}
