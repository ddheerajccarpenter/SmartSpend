"use client";
import {
	faArrowRight,
	faCompress,
	faExpand,
	faMicrophone,
	faStop,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useRef, useState } from "react";
import { TransactionRow } from "@/components/financial/FinancialDisplay";
import { IconButton } from "@/components/ui/Buttons";
import { getCategoryIcon } from "@/lib/finance/categories";
import { notifyFinanceChanged, useFinance } from "@/lib/finance/client-context";
import { formatPaise } from "@/lib/finance/money";
import {
	pickSupportedAudioMimeType,
	prepareAudioForTranscription,
	stopAfterSpeech,
} from "@/lib/gemini/voice";
import type { ExpenseRow } from "@/lib/supabase/types";

type ExpenseHomeProps = {
	onEdit: (row: ExpenseRow) => void;
	onClarify?: (note: string, defaultDate: string) => void;
};

type SavedBatchItem = {
	amountMinor: number;
	description: string;
	category: string;
	expenseDate: string;
};

function formatElapsedSeconds(seconds: number): string {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function ExpenseHome({ onEdit, onClarify }: ExpenseHomeProps) {
	const { summary, refresh, deleteExpense, setPeriodMonth } = useFinance();
	const [text, setText] = useState("");
	const [status, setStatus] = useState("");
	const [statusIsError, setStatusIsError] = useState(false);
	const [needsClarification, setNeedsClarification] = useState(false);
	const [busy, setBusy] = useState(false);
	const [undo, setUndo] = useState("");
	const [listening, setListening] = useState(false);
	const [elapsedSeconds, setElapsedSeconds] = useState(0);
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
		setStatus(source === "ai_voice" ? "Saving expense…" : "Understanding and saving…");

		const prior = pending.current;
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
				setNeedsClarification(response.status === 422);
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
				setStatus(`${countLabel}${amountSuffix}${dateSuffix}`);
			}
		} catch (e) {
			if (e instanceof DOMException && e.name === "AbortError") {
				return;
			}
			setErrorStatus(
				e,
				needsClarification || (e instanceof Error && /amount|date|separate/i.test(e.message)),
			);
		} finally {
			if (activeAbort.current === controller) {
				activeAbort.current = null;
			}
			lock.current = false;
			if (mounted.current) {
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
			setStatus("Expenses undone.");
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
		setStatus("Waiting for microphone permission…");

		let stream: MediaStream | undefined;
		let stopMeter = () => {};
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const release = () => stream?.getTracks().forEach((track) => track.stop());
			if (!mounted.current) {
				release();
				lock.current = false;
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
					if (!mounted.current || cancelled) return;
					if (bytes > 3_500_000)
						throw new Error("Recording too large. Keep clips under 30 seconds.");
					if (chunks.length === 0 || bytes < 64) {
						throw new Error("No audio recorded. Speak clearly and try again.");
					}

					setStatus("Understanding expense…");
					const prepared = await prepareAudioForTranscription(chunks, recorder.mimeType);
					if (!mounted.current || cancelled) return;

					const controller = new AbortController();
					activeAbort.current = controller;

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
						return;
					}
					if (mounted.current) {
						setErrorStatus(e);
					}
				} finally {
					activeAbort.current = null;
					lock.current = false;
					if (mounted.current) {
						setBusy(false);
					}
				}
			};

			recorder.start(500);
			stopMeter = stopAfterSpeech(stream, finish);
			setListening(true);
			setStatus("Listening…");
		} catch (e) {
			stopMeter();
			stream?.getTracks().forEach((t) => t.stop());
			stop.current = null;
			cancelCapture.current = null;
			lock.current = false;
			if (mounted.current) {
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

	return (
		<div className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-1 gap-5">
			<section className="ss-surface w-full min-w-0 rounded-3xl p-4 sm:p-5">
				<h1 className="font-display text-xl">Add an expense</h1>
				<form
					className="my-3 flex w-full min-w-0 items-center gap-2"
					onSubmit={(e) => {
						e.preventDefault();
						void save(text, pending.current?.text === text ? pending.current.source : "ai_text");
					}}
				>
					<textarea
						cols={1}
						rows={expanded ? 4 : 1}
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
								e.preventDefault();
								e.currentTarget.form?.requestSubmit();
							}
						}}
						aria-label="Expense note"
						className={`min-w-0 w-full flex-1 resize-none border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-base leading-snug text-[var(--text)] placeholder:text-[var(--text-muted)] sm:px-4 sm:py-4 sm:text-lg ${
							expanded ? "rounded-2xl" : "rounded-full"
						}`}
						placeholder="₹84 bus and ₹45 cab"
						value={text}
						disabled={busy}
						maxLength={500}
						onChange={(e) => {
							setText(e.target.value);
							if (needsClarification) setNeedsClarification(false);
						}}
					/>
					<IconButton
						icon={expanded ? faCompress : faExpand}
						label={expanded ? "Collapse expense editor" : "Expand expense editor"}
						aria-expanded={expanded}
						onClick={() => setExpanded((v) => !v)}
						className="!h-11 !w-11 !text-base sm:!h-14 sm:!w-14 sm:!text-xl"
					/>
					<IconButton
						className="!h-11 !w-11 !text-base sm:!h-14 sm:!w-14 sm:!text-xl"
						variant="accent"
						type="submit"
						label="Save expenses"
						icon={faArrowRight}
						disabled={busy || !text.trim()}
					/>
				</form>
				<button
					type="button"
					disabled={busy && !listening}
					onClick={() => void record()}
					className={`ss-focus ss-pressable flex min-h-16 w-full items-center justify-center gap-3 rounded-3xl bg-[var(--accent)] px-4 py-3.5 text-base font-semibold text-[var(--accent-fg)] disabled:cursor-not-allowed disabled:opacity-55 sm:min-h-20 sm:gap-4 sm:px-6 sm:py-4 sm:text-xl ${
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
				</button>
				{listening && (
					<div className="mt-2.5 flex items-center justify-between gap-2">
						<span className="text-xs text-[var(--text-muted)]">
							Recording up to 0:30 · Tap above when finished
						</span>
						<button
							className="ss-focus font-primary min-h-10 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-xs font-semibold text-[var(--text)]"
							type="button"
							onClick={() => {
								cancelCapture.current?.();
								setStatusIsError(false);
								setStatus("Cancelled.");
							}}
						>
							Cancel
						</button>
					</div>
				)}
				<p className="mt-2 text-xs text-[var(--text-muted)]">
					Tap to send up to 30 seconds of audio to Google for transcription. Pause when finished to
					save.
				</p>
				{status ? (
					<div
						role="status"
						className={`ss-row-enter mt-2 flex flex-wrap items-center gap-2 text-sm ${
							statusIsError ? "text-[var(--danger)]" : "text-[var(--text)]"
						}`}
					>
						<span>{status}</span>
						{undo ? (
							<button
								type="button"
								className="ss-focus font-primary font-semibold underline"
								disabled={busy}
								onClick={() => void reverse()}
							>
								Undo
							</button>
						) : null}
						{needsClarification && onClarify && text.trim() ? (
							<button
								type="button"
								className="ss-focus font-primary rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-xs font-semibold text-[var(--text)]"
								onClick={() => onClarify(text.trim(), day || summary?.todayDate || "")}
							>
								Edit details
							</button>
						) : null}
					</div>
				) : null}
			</section>
			<section className="w-full min-w-0">
				<div className="flex flex-wrap items-center justify-between gap-2.5">
					<h2 className="font-display text-xl">
						{day === summary?.todayDate ? "Today" : day} ·{" "}
						{formatPaise(rows.reduce((n, r) => n + r.amount_minor, 0))}
					</h2>
					<div className="flex items-center gap-2">
						{selected && summary?.todayDate && selected !== summary.todayDate ? (
							<button
								type="button"
								onClick={() => setSelected("")}
								className="ss-focus font-primary min-h-10 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text)]"
							>
								Today
							</button>
						) : null}
						<input
							type="date"
							aria-label="Expense day"
							value={day}
							onChange={(e) => setSelected(e.target.value)}
							className="ss-focus tabular-nums min-h-10 max-w-full rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)]"
						/>
					</div>
				</div>
				<div className="mt-3 grid grid-cols-1 gap-2">
					{rows.map((row) => (
						<TransactionRow
							key={row.id}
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
					))}
					{!rows.length && (
						<p className="text-sm text-[var(--text-muted)]">No expenses for this day.</p>
					)}
				</div>
			</section>
		</div>
	);
}
