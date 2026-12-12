"use client";
import {
	faArrowRight,
	faCheck,
	faChevronLeft,
	faChevronRight,
	faCompress,
	faExpand,
	faMicrophone,
	faPlus,
	faStop,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { TransactionRow } from "@/components/financial/FinancialDisplay";
import { GlassButton, GlassCard, GlassLayer } from "@/components/liquid-glass";
import { IconButton, PrimaryButton, SecondaryButton } from "@/components/ui/Buttons";
import { pushToast } from "@/components/ui/Toast";
import { getCategoryIcon } from "@/lib/finance/categories";
import { notifyFinanceChanged, useFinance } from "@/lib/finance/client-context";
import { formatPaise } from "@/lib/finance/money";
import {
	pickSupportedAudioMimeType,
	prepareAudioForTranscription,
	stopAfterSpeech,
} from "@/lib/gemini/voice";
import { useTabWorkspace } from "@/lib/navigation/tab-context";
import type { ExpenseRow } from "@/lib/supabase/types";

type ExpenseHomeProps = {
	onEdit: (row: ExpenseRow) => void;
	onClarify?: (note: string, defaultDate: string) => void;
	onManual?: (defaultDate: string) => void;
};

type SavedBatchItem = {
	amountMinor: number;
	description: string;
	category: string;
	expenseDate: string;
};

type PipelineStage =
	| "idle"
	| "mic"
	| "listening"
	| "encoding"
	| "transcribing"
	| "extracting"
	| "saving";

const QUICK_EXAMPLES = ["₹84 bus and ₹45 cab", "₹150 lunch", "Auto 60"] as const;

const PIPELINE_STEPS: Array<{ id: PipelineStage; label: string }> = [
	{ id: "listening", label: "Listen" },
	{ id: "encoding", label: "Audio" },
	{ id: "transcribing", label: "Gemini AI" },
	{ id: "saving", label: "Save" },
];

function formatElapsedSeconds(seconds: number): string {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${mins}:${String(secs).padStart(2, "0")}`;
}

function shiftIsoDay(isoDate: string, deltaDays: number): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
	const dt = new Date(`${isoDate}T12:00:00Z`);
	dt.setUTCDate(dt.getUTCDate() + deltaDays);
	return dt.toISOString().slice(0, 10);
}

function describeStage(stage: PipelineStage, elapsedSeconds: number): string {
	switch (stage) {
		case "mic":
			return "Waiting for microphone permission…";
		case "listening":
			return `Listening live (${formatElapsedSeconds(elapsedSeconds)} / 0:30) — speak naturally, brief pauses won't cut you off.`;
		case "encoding":
			return "Preparing audio…";
		case "transcribing":
			return "Transcribing your recording…";
		case "extracting":
			return "Checking amounts, dates and categories…";
		case "saving":
			return "Saving your expenses…";
		default:
			return "";
	}
}

export function ExpenseHome({ onEdit, onClarify, onManual }: ExpenseHomeProps) {
	const { summary, refresh, deleteExpense, setPeriodMonth } = useFinance();
	const tabWorkspace = useTabWorkspace();
	const [text, setText] = useState("");
	const [status, setStatus] = useState("");
	const [statusIsError, setStatusIsError] = useState(false);
	const [needsClarification, setNeedsClarification] = useState(false);
	const [busy, setBusy] = useState(false);
	const [undo, setUndo] = useState("");
	const [listening, setListening] = useState(false);
	const [stage, setStage] = useState<PipelineStage>("idle");
	const [elapsedSeconds, setElapsedSeconds] = useState(0);
	const [savedBatch, setSavedBatch] = useState<{
		summaryText: string;
		items: SavedBatchItem[];
		totalMinor: number;
	} | null>(null);
	const lock = useRef(false);
	const stop = useRef<null | (() => void)>(null);
	const mounted = useRef(false);
	const cancelCapture = useRef<null | (() => void)>(null);
	const activeAbort = useRef<AbortController | null>(null);
	const [expanded, setExpanded] = useState(false);
	const pending = useRef<{ text: string; source: string; requestId: string } | null>(null);
	const [selected, setSelected] = useState("");

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			cancelCapture.current?.();
			activeAbort.current?.abort();
		};
	}, []);

	useEffect(() => {
		if (!listening) {
			setElapsedSeconds(0);
			return;
		}
		const startedAt = Date.now();
		const interval = setInterval(() => {
			setElapsedSeconds(Math.min(30, Math.floor((Date.now() - startedAt) / 1000)));
		}, 500);
		return () => clearInterval(interval);
	}, [listening]);

	const setErrorStatus = (e: unknown, clarify = false) => {
		setStatusIsError(true);
		setNeedsClarification(clarify);
		setStatus(e instanceof Error ? e.message : "Network error. Try again.");
	};

	async function save(note: string, source: string) {
		if (!note.trim() || lock.current) return;
		lock.current = true;
		setBusy(true);
		setStatusIsError(false);
		setNeedsClarification(false);
		setStage(source === "ai_voice" ? "saving" : "extracting");
		setStatus(source === "ai_voice" ? "Saving expense…" : "Understanding and saving…");

		const prior = pending.current;
		let clarify = false;
		const batch =
			prior?.text === note && prior.source === source
				? prior
				: { text: note, source, requestId: crypto.randomUUID() };
		pending.current = batch;

		const controller = new AbortController();
		activeAbort.current = controller;

		try {
			const response = await fetch("/api/expenses/quick", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ...batch, retry: batch === prior }),
				signal: controller.signal,
			});
			const data = (await response.json().catch(() => ({}))) as {
				error?: string;
				result?: { count: number; undone: boolean };
				items?: SavedBatchItem[];
			};
			if (!response.ok || !data.result?.count) {
				clarify = response.status === 422;
				throw new Error(data.error || "Save could not be confirmed. Retry.");
			}
			pending.current = null;
			setText("");
			setNeedsClarification(false);

			const savedItems = Array.isArray(data.items) ? data.items : [];
			const distinctDates = Array.from(new Set(savedItems.map((item) => item.expenseDate)));
			const today = summary?.todayDate || "";
			if (distinctDates.length === 1 && distinctDates[0] && distinctDates[0] !== today) {
				setSelected(distinctDates[0]);
			} else {
				setSelected("");
			}

			setUndo(data.result.undone ? "" : batch.requestId);
			setStage("saving");
			notifyFinanceChanged();
			await refresh();
			if (!mounted.current) return;
			setStatusIsError(false);
			if (data.result.undone) {
				setStatus("Already undone.");
			} else {
				const countLabel =
					data.result.count === 1 ? "1 expense added" : `${data.result.count} expenses added`;
				const totalSavedMinor = savedItems.reduce((sum, item) => sum + item.amountMinor, 0);
				const amountSuffix = totalSavedMinor > 0 ? ` (${formatPaise(totalSavedMinor)})` : "";
				const dateSuffix =
					distinctDates.length === 1 && distinctDates[0] && distinctDates[0] !== today
						? ` for ${distinctDates[0]}`
						: "";
				const msg = `${countLabel}${amountSuffix}${dateSuffix}`;
				setStatus(msg);
				setSavedBatch({
					summaryText: msg,
					items: savedItems,
					totalMinor: totalSavedMinor,
				});
				pushToast({
					title: "Added successfully",
					detail: msg,
					tone: "success",
				});
			}
		} catch (e) {
			if (e instanceof DOMException && e.name === "AbortError") {
				return;
			}
			setErrorStatus(e, clarify || (e instanceof Error && /amount|date|separate/i.test(e.message)));
		} finally {
			if (activeAbort.current === controller) {
				activeAbort.current = null;
			}
			lock.current = false;
			if (mounted.current) {
				setStage("idle");
				setBusy(false);
			}
		}
	}

	async function reverse() {
		if (lock.current || !undo) return;
		lock.current = true;
		setBusy(true);
		setStatusIsError(false);
		setNeedsClarification(false);
		try {
			const response = await fetch("/api/expenses/quick", {
				method: "DELETE",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ requestId: undo }),
			});
			if (!response.ok) {
				const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
				throw new Error(errPayload.error || "Undo failed.");
			}
			setUndo("");
			setSavedBatch(null);
			setStatus("Expenses undone.");
			pushToast({ title: "Expense batch undone", tone: "info" });
			notifyFinanceChanged();
			await refresh();
		} catch (e) {
			setErrorStatus(e);
		} finally {
			lock.current = false;
			if (mounted.current) {
				setBusy(false);
			}
		}
	}

	async function record() {
		if (stop.current) {
			stop.current();
			return;
		}
		if (lock.current) return;
		if (
			typeof navigator === "undefined" ||
			!navigator.mediaDevices?.getUserMedia ||
			typeof MediaRecorder === "undefined"
		) {
			setErrorStatus(new Error("Voice unavailable in this browser. Type your expense."));
			return;
		}

		lock.current = true;
		setBusy(true);
		setStatusIsError(false);
		setNeedsClarification(false);
		setStage("mic");
		setStatus("Waiting for microphone permission…");

		let stream: MediaStream | undefined;
		let stopMeter = () => {};
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const release = () => stream?.getTracks().forEach((track) => track.stop());
			if (!mounted.current) {
				release();
				lock.current = false;
				setStage("idle");
				setBusy(false);
				return;
			}

			const mimeType = pickSupportedAudioMimeType();
			const recorder = mimeType
				? new MediaRecorder(stream, { mimeType })
				: new MediaRecorder(stream);
			const chunks: Blob[] = [];
			let bytes = 0;

			const finish = () => {
				if (recorder.state !== "inactive") {
					try {
						recorder.stop();
					} catch {
						// Ignore already stopped recorder.
					}
				}
			};

			const timer = setTimeout(finish, 30_000);
			let cancelled = false;
			stop.current = finish;
			cancelCapture.current = () => {
				cancelled = true;
				activeAbort.current?.abort();
				finish();
			};

			recorder.ondataavailable = (e) => {
				if (e.data && e.data.size > 0) {
					bytes += e.data.size;
					if (bytes <= 3_500_000) {
						chunks.push(e.data);
					} else {
						finish();
					}
				}
			};

			recorder.onerror = () => {
				cancelled = true;
				finish();
				if (mounted.current) {
					setStage("idle");
					setErrorStatus(new Error("Recording interrupted. Try again or type your expense."));
				}
			};

			recorder.onstop = async () => {
				clearTimeout(timer);
				stopMeter();
				release();
				stop.current = null;
				cancelCapture.current = null;
				if (mounted.current) {
					setListening(false);
				}

				try {
					if (!mounted.current || cancelled) {
						if (mounted.current) setStage("idle");
						return;
					}
					if (bytes > 3_500_000)
						throw new Error("Recording too large. Keep clips under 30 seconds.");
					if (chunks.length === 0 || bytes < 64) {
						throw new Error("No audio recorded. Speak clearly and try again.");
					}

					setStage("encoding");
					setStatus("Preparing audio…");
					const prepared = await prepareAudioForTranscription(chunks, recorder.mimeType);
					if (!mounted.current || cancelled) return;

					const controller = new AbortController();
					activeAbort.current = controller;

					setStage("transcribing");
					setStatus("Understanding expense…");
					const res = await fetch("/api/ai/transcribe", {
						method: "POST",
						headers: { "Content-Type": prepared.contentType },
						body: prepared.blob,
						signal: controller.signal,
					});
					const data = (await res.json().catch(() => ({}))) as {
						error?: string;
						transcript?: string;
					};
					if (!res.ok || !data.transcript) {
						throw new Error(data.error || "Unable to process this recording.");
					}
					if (!mounted.current || cancelled) return;

					activeAbort.current = null;
					setText(data.transcript);
					lock.current = false;
					await save(data.transcript, "ai_voice");
				} catch (e) {
					if (e instanceof DOMException && e.name === "AbortError") {
						if (mounted.current) setStage("idle");
						return;
					}
					if (mounted.current) {
						setStage("idle");
						setErrorStatus(e);
					}
				} finally {
					activeAbort.current = null;
					lock.current = false;
					if (mounted.current) {
						setStage("idle");
						setBusy(false);
					}
				}
			};

			recorder.start(500);
			stopMeter = stopAfterSpeech(stream, finish);
			setListening(true);
			setStage("listening");
			setStatus("Listening…");
		} catch (e) {
			stopMeter();
			stream?.getTracks().forEach((t) => t.stop());
			stop.current = null;
			cancelCapture.current = null;
			lock.current = false;
			if (mounted.current) {
				setStage("idle");
				setBusy(false);
				setListening(false);
				const msg =
					e instanceof DOMException && e.name === "NotAllowedError"
						? "Microphone permission denied. Type your expense."
						: "Microphone unavailable. Type your expense.";
				setErrorStatus(new Error(msg));
			}
		}
	}

	useEffect(() => {
		const date = selected || summary?.todayDate;
		if (date) setPeriodMonth(date);
	}, [selected, summary?.todayDate, setPeriodMonth]);

	const day = selected || summary?.todayDate || "";
	const rows = (summary?.monthExpenses ?? []).filter((row) => row.expense_date === day);
	const largest = rows.reduce<ExpenseRow | undefined>(
		(best, row) => (!best || row.amount_minor > best.amount_minor ? row : best),
		undefined,
	);
	const remainingMinor = summary?.safeToSpend?.safeToSpendMinor;
	const activeStepOrder =
		stage === "mic" || stage === "listening"
			? 0
			: stage === "encoding"
				? 1
				: stage === "transcribing" || stage === "extracting"
					? 2
					: stage === "saving"
						? 3
						: -1;

	return (
		<div className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-1 gap-5">
			<GlassCard className="w-full min-w-0 overflow-hidden rounded-[28px] !p-0">
				{savedBatch ? (
					<div
						key="saved"
						role="status"
						className="ss-row-enter flex min-w-0 flex-col justify-between gap-4 p-3 min-[360px]:p-4 sm:p-5"
					>
						<div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
							<div className="flex items-center gap-3">
								<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--positive-soft)] text-[var(--positive)]">
									<FontAwesomeIcon icon={faCheck} className="text-sm" />
								</span>
								<div className="min-w-0">
									<h2 className="font-display text-lg font-bold text-[var(--text)]">
										Expense saved
									</h2>
									<p className="text-xs text-[var(--text-muted)]">{savedBatch.summaryText}</p>
								</div>
							</div>
							{savedBatch.totalMinor > 0 ? (
								<span className="font-display tabular-nums text-lg font-bold text-[var(--text)]">
									{formatPaise(savedBatch.totalMinor)}
								</span>
							) : null}
						</div>

						{savedBatch.items.length > 0 ? (
							<div className="flex flex-col gap-2">
								{savedBatch.items.slice(0, 4).map((item, idx) => (
									<div
										key={`${item.expenseDate}-${item.amountMinor}-${idx}`}
										className="ss-surface-secondary flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-xs"
									>
										<span className="flex min-w-0 items-center gap-2.5">
											<FontAwesomeIcon
												icon={getCategoryIcon(item.category)}
												className="shrink-0 text-[var(--text-muted)]"
											/>
											<span className="truncate font-medium text-[var(--text)]">
												{item.description || item.category}
											</span>
										</span>
										<span className="tabular-nums shrink-0 font-semibold text-[var(--text)]">
											{formatPaise(item.amountMinor)}
										</span>
									</div>
								))}
							</div>
						) : null}

						{statusIsError && (
							<p role="alert" className="text-sm text-[var(--danger)]">
								{status}
							</p>
						)}
						<div className="flex flex-wrap items-center justify-end gap-2 pt-1">
							{undo ? (
								<SecondaryButton size="sm" disabled={busy} onClick={() => void reverse()}>
									Undo
								</SecondaryButton>
							) : null}
							<PrimaryButton
								size="sm"
								disabled={busy}
								onClick={() => {
									setSavedBatch(null);
									setStatus("");
								}}
							>
								Add another
							</PrimaryButton>
						</div>
					</div>
				) : (
					<div key="entry" className="w-full min-w-0 p-3 min-[360px]:p-4 sm:p-6">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h1 className="font-primary text-base font-semibold tracking-tight min-[380px]:text-lg sm:text-2xl">
								Add an expense
							</h1>
							{onManual ? (
								<GlassButton
									type="button"
									material="clear"
									tint={0.68}
									size="sm"
									tempo="quick"
									icon={<FontAwesomeIcon icon={faPlus} className="text-[11px]" />}
									iconPosition="start"
									onClick={() => onManual(day || summary?.todayDate || "")}
									className="font-primary !h-11 !px-3 !text-[13px]"
								>
									Manual
								</GlassButton>
							) : null}
							<div className="order-last flex min-w-0 basis-full empty:hidden sm:basis-auto">
								{typeof remainingMinor === "number" ? (
									<GlassButton
										asChild
										material="clear"
										tint={0.68}
										size="sm"
										tempo="quick"
										className="font-primary !h-auto min-h-10 !px-3 py-2 !text-[13px] !whitespace-normal"
									>
										<Link
											href="/budget"
											onClick={(event) => tabWorkspace?.onTabLinkClick("/budget", event)}
										>
											{remainingMinor < 0
												? `${formatPaise(-remainingMinor)} over budget`
												: `${formatPaise(remainingMinor)} left`}
										</Link>
									</GlassButton>
								) : null}
							</div>
						</div>
						<form
							className="mt-3 mb-3 grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2"
							onSubmit={(e) => {
								e.preventDefault();
								void save(
									text,
									pending.current?.text === text ? pending.current.source : "ai_text",
								);
							}}
						>
							<div
								data-glass-host=""
								className={`ss-surface-secondary relative flex min-w-0 flex-1 items-center focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus-ring)] ${
									expanded ? "col-span-full rounded-2xl sm:col-span-1" : "rounded-full"
								}`}
							>
								<GlassLayer swell={false} tint={0.62} />
								<textarea
									cols={1}
									rows={1}
									onKeyDown={(e) => {
										if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
											e.preventDefault();
											e.currentTarget.form?.requestSubmit();
										}
									}}
									aria-label="Expense note"
									className={`min-w-0 w-full resize-none bg-transparent px-3 py-3 text-base leading-snug text-[var(--text)] outline-none placeholder:text-[var(--text-muted)] sm:px-5 sm:py-3.5 sm:text-lg transition-[height] duration-150 ${expanded ? "h-32" : "h-12 sm:h-14"}`}
									placeholder="₹150 lunch"
									value={text}
									disabled={busy}
									maxLength={500}
									onChange={(e) => {
										setText(e.target.value);
										if (needsClarification) setNeedsClarification(false);
									}}
								/>
							</div>
							<IconButton
								icon={expanded ? faCompress : faExpand}
								label={expanded ? "Collapse expense editor" : "Expand expense editor"}
								aria-expanded={expanded}
								onClick={() => setExpanded((v) => !v)}
								className="col-start-2 !h-11 !w-11 !text-base sm:!h-14 sm:!w-14 sm:!text-xl"
							/>
							<span className="inline-flex shrink-0">
								<IconButton
									className="!h-11 !w-11 !text-base sm:!h-14 sm:!w-14 sm:!text-xl"
									variant="accent"
									type="submit"
									label="Save expenses"
									icon={faArrowRight}
									disabled={busy || !text.trim()}
								/>
							</span>
						</form>

						<div className="w-full">
							<GlassButton
								type="button"
								material="tinted"
								size="xl"
								pull={false}
								optics={{ shadow: 0, inner: 0.12, bevel: 0.4, rim: 0.4, caustic: 0 }}
								tempo="quick"
								disabled={busy && !listening}
								onClick={() => void record()}
								className={`ss-voice-control !h-auto min-h-16 w-full !gap-3 !whitespace-normal rounded-[20px] bg-[var(--accent)] !px-3 py-3.5 !text-base font-semibold text-[var(--accent-fg)] sm:min-h-[72px] sm:!text-lg [&_svg]:!size-6 ${
									listening ? "ss-voice-listening" : ""
								}`}
							>
								<FontAwesomeIcon
									className="text-2xl sm:text-3xl"
									icon={listening ? faStop : faMicrophone}
								/>
								<span>
									{listening
										? `Stop and save (${formatElapsedSeconds(elapsedSeconds)})`
										: "Speak an expense"}
								</span>
								{listening ? (
									<span
										aria-hidden="true"
										className="hidden items-center gap-1 min-[380px]:inline-flex"
									>
										<span className="ss-eq-bar" />
										<span className="ss-eq-bar" />
										<span className="ss-eq-bar" />
									</span>
								) : null}
							</GlassButton>
						</div>

						{!text && !busy && !listening ? (
							<div className="ss-chip-strip mt-2 flex items-center gap-2">
								{QUICK_EXAMPLES.map((sample) => (
									<GlassButton
										key={sample}
										type="button"
										material="clear"
										tint={0.62}
										size="sm"
										tempo="quick"
										onClick={() => setText(sample)}
										className="!h-9 !px-3 !text-xs font-medium"
									>
										{sample}
									</GlassButton>
								))}
							</div>
						) : null}

						{stage !== "idle" ? (
							<div
								role="status"
								aria-live="polite"
								className="ss-surface-secondary ss-row-enter mt-3 rounded-2xl p-3.5"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="flex flex-wrap items-center gap-1.5">
										{PIPELINE_STEPS.map((step, idx) => {
											const isCurrent = idx === activeStepOrder;
											const isDone = activeStepOrder > idx;
											return (
												<span
													key={step.id}
													className={`font-primary inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
														isCurrent
															? "ss-chip-pop bg-[var(--accent)] text-[var(--accent-fg)]"
															: isDone
																? "border border-[var(--border)] bg-[var(--surface)]/80 text-[var(--text)]"
																: "text-[var(--text-muted)]"
													}`}
												>
													{step.label}
												</span>
											);
										})}
									</div>
									{listening ? (
										<SecondaryButton
											size="sm"
											onClick={() => {
												cancelCapture.current?.();
												setStage("idle");
												setStatusIsError(false);
												setStatus("Cancelled.");
											}}
										>
											Cancel
										</SecondaryButton>
									) : null}
								</div>
								<p className="mt-2 text-xs text-[var(--text)]">
									{describeStage(stage, elapsedSeconds)}
								</p>
								<div className="ss-progress-indeterminate mt-2 h-1 w-full rounded-full bg-[var(--border)]" />
							</div>
						) : null}

						<p className="mt-3 text-[13px] leading-5 text-[var(--text-muted)]">
							Record up to 30 seconds. Audio goes to Google for transcription. Pause to save.
						</p>
						{status && stage === "idle" ? (
							<div
								key={status}
								role="status"
								className={`ss-status-pop mt-2 flex flex-wrap items-center gap-2 text-sm ${
									statusIsError ? "text-[var(--danger)]" : "text-[var(--text)]"
								}`}
							>
								<span>{status}</span>
								{undo ? (
									<SecondaryButton
										size="sm"
										type="button"
										className="ss-focus font-primary font-semibold underline"
										disabled={busy}
										onClick={() => void reverse()}
									>
										Undo
									</SecondaryButton>
								) : null}
								{needsClarification && onClarify && text.trim() ? (
									<SecondaryButton
										size="sm"
										onClick={() => onClarify(text.trim(), day || summary?.todayDate || "")}
									>
										Edit details
									</SecondaryButton>
								) : null}
							</div>
						) : null}
					</div>
				)}
			</GlassCard>
			<section className="w-full min-w-0">
				<div className="flex flex-wrap items-center justify-between gap-2.5">
					<h2 className="font-primary tabular-nums text-lg font-semibold tracking-tight">
						{day === summary?.todayDate ? "Today" : day} ·{" "}
						{formatPaise(rows.reduce((n, r) => n + r.amount_minor, 0))}
					</h2>
					{selected && summary?.todayDate && selected !== summary.todayDate ? (
						<SecondaryButton size="sm" onClick={() => setSelected("")}>
							Today
						</SecondaryButton>
					) : null}
					<div className="flex min-w-0 w-full items-center justify-between gap-1.5 sm:w-auto">
						{day ? (
							<IconButton
								icon={faChevronLeft}
								label="Earlier day"
								size="sm"
								onClick={() => setSelected(shiftIsoDay(day, -1))}
							/>
						) : null}
						<div
							data-glass-host=""
							className="ss-surface flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-full px-2"
						>
							<GlassLayer swell={false} tint={0.62} />
							<input
								type="date"
								aria-label="Expense day"
								value={day}
								onChange={(e) => setSelected(e.target.value)}
								className="ss-focus tabular-nums min-h-11 min-w-0 max-w-full bg-transparent py-1.5 text-sm font-medium text-[var(--text)] outline-none"
							/>
						</div>
						{day ? (
							<IconButton
								icon={faChevronRight}
								label="Next day"
								size="sm"
								onClick={() => setSelected(shiftIsoDay(day, 1))}
							/>
						) : null}
					</div>
				</div>
				<div className="mt-3 grid grid-cols-1 gap-2">
					{rows.map((row, index) => (
						<div
							key={row.id}
							style={{ "--stagger-index": Math.min(index, 8) } as React.CSSProperties}
							className="ss-stagger-item min-w-0"
						>
							<TransactionRow
								icon={getCategoryIcon(row.category)}
								description={row.description || row.category}
								categoryLabel={
									row.category +
									(rows.length > 1 && day === summary?.todayDate && row.id === largest?.id
										? " · Largest today"
										: "")
								}
								date={row.expense_date}
								amount={formatPaise(row.amount_minor)}
								onEdit={() => onEdit(row)}
								onDelete={() => void deleteExpense(row.id).catch((e) => setErrorStatus(e))}
							/>
						</div>
					))}
					{!rows.length && (
						<p className="ss-divider-top py-5 text-sm text-[var(--text-muted)]">
							No expenses for this day.
						</p>
					)}
				</div>
			</section>
		</div>
	);
}
