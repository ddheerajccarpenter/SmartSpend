"use client";
import { useEffect, useRef, useState } from "react";
import {
	faArrowRight,
	faMicrophone,
	faStop,
	faExpand,
	faCompress,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { IconButton } from "@/components/ui/Buttons";
import { TransactionRow } from "@/components/financial/FinancialDisplay";
import { getCategoryIcon } from "@/lib/finance/categories";
import { useFinance, notifyFinanceChanged } from "@/lib/finance/client-context";
import { formatPaise } from "@/lib/finance/money";
import { pcmWave, stopAfterSpeech } from "@/lib/gemini/voice";
import type { ExpenseRow } from "@/lib/supabase/types";

export function ExpenseHome({ onEdit }: { onEdit: (row: ExpenseRow) => void }) {
	const { summary, refresh, deleteExpense, setPeriodMonth } = useFinance();
	const [text, setText] = useState(""),
		[status, setStatus] = useState(""),
		[busy, setBusy] = useState(false);
	const [undo, setUndo] = useState(""),
		[listening, setListening] = useState(false);
	const lock = useRef(false),
		stop = useRef<null | (() => void)>(null),
		mounted = useRef(false);
	const cancelCapture = useRef<null | (() => void)>(null);
	const [expanded, setExpanded] = useState(false);
	const pending = useRef<{ text: string; source: string; requestId: string } | null>(null);
	const [selected, setSelected] = useState("");
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			cancelCapture.current?.();
		};
	}, []);
	const message = (e: unknown) =>
		setStatus(e instanceof Error ? e.message : "Network error. Try again.");
	async function save(note: string, source: string) {
		if (!note.trim() || lock.current) return;
		lock.current = true;
		setBusy(true);
		setStatus("Saving…");
		const prior = pending.current;
		const batch =
			prior?.text === note && prior.source === source
				? prior
				: { text: note, source, requestId: crypto.randomUUID() };
		pending.current = batch;
		try {
			const response = await fetch("/api/expenses/quick", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ...batch, retry: batch === prior }),
			});
			const data = (await response.json()) as {
				error?: string;
				result?: { count: number; undone: boolean };
			};
			if (!response.ok || !data.result?.count)
				throw new Error(data.error || "Save could not be confirmed. Retry.");
			pending.current = null;
			setText("");
			setSelected("");
			setUndo(data.result.undone ? "" : batch.requestId);
			setStatus(
				data.result.undone
					? "Already undone."
					: data.result.count === 1
						? "1 expense added"
						: data.result.count + " expenses added",
			);
			notifyFinanceChanged();
			await refresh();
		} catch (e) {
			message(e);
		} finally {
			lock.current = false;
			setBusy(false);
		}
	}
	async function reverse() {
		if (lock.current) return;
		lock.current = true;
		setBusy(true);
		try {
			const response = await fetch("/api/expenses/quick", {
				method: "DELETE",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ requestId: undo }),
			});
			if (!response.ok)
				throw new Error(((await response.json()) as { error?: string }).error || "Undo failed.");
			setUndo("");
			setStatus("Expenses undone.");
			notifyFinanceChanged();
			await refresh();
		} catch (e) {
			message(e);
		} finally {
			lock.current = false;
			setBusy(false);
		}
	}
	async function record() {
		if (stop.current) {
			stop.current();
			return;
		}
		if (lock.current) return;
		if (
			!navigator.mediaDevices?.getUserMedia ||
			typeof MediaRecorder === "undefined" ||
			typeof AudioContext === "undefined"
		) {
			setStatus("Voice unavailable in this browser. Type your expense.");
			return;
		}
		lock.current = true;
		setBusy(true);
		setStatus("Waiting for microphone permission…");
		let stream: MediaStream | undefined;
		let stopMeter = () => {};
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
			const release = () => stream?.getTracks().forEach((track) => track.stop());
			if (!mounted.current) {
				release();
				return;
			}
			const recorder = new MediaRecorder(stream),
				chunks: Blob[] = [];
			let bytes = 0;
			const finish = () => {
				if (recorder.state !== "inactive") recorder.stop();
			};
			const timer = setTimeout(finish, 30000);
			let cancelled = false;
			stop.current = finish;
			cancelCapture.current = () => {
				cancelled = true;
				finish();
			};
			recorder.ondataavailable = (e) => {
				bytes += e.data.size;
				if (bytes <= 4000000) chunks.push(e.data);
				else finish();
			};
			recorder.onstop = async () => {
				clearTimeout(timer);
				stopMeter();
				release();
				stop.current = null;
				cancelCapture.current = null;
				setListening(false);
				try {
					if (!mounted.current || cancelled) return;
					if (bytes > 4000000) throw new Error("Recording too large.");
					setStatus("Transcribing…");
					const wav = await pcmWave(new Blob(chunks, { type: recorder.mimeType }));
					if (!mounted.current) return;
					const res = await fetch("/api/ai/transcribe", { method: "POST", body: wav });
					const data = (await res.json()) as { error?: string; transcript?: string };
					if (!res.ok || !data.transcript)
						throw new Error(data.error || "Could not hear the expense.");
					if (!mounted.current) return;
					setText(data.transcript);
					lock.current = false;
					await save(data.transcript, "ai_voice");
				} catch (e) {
					message(e);
				} finally {
					lock.current = false;
					setBusy(false);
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
			lock.current = false;
			setBusy(false);
			setStatus(
				e instanceof DOMException && e.name === "NotAllowedError"
					? "Microphone permission denied. Type your expense."
					: "Microphone unavailable. Type your expense.",
			);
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
		<div className="mx-auto grid w-full max-w-3xl gap-5">
			<section className="ss-surface rounded-3xl p-5">
				<h1 className="font-display text-xl">Add an expense</h1>
				<form
					className="my-3 flex items-center gap-2"
					onSubmit={(e) => {
						e.preventDefault();
						void save(text, pending.current?.text === text ? pending.current.source : "ai_text");
					}}
				>
					<textarea
						rows={expanded ? 4 : 1}
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
								e.preventDefault();
								e.currentTarget.form?.requestSubmit();
							}
						}}
						aria-label="Expense note"
						className="min-w-0 flex-1 rounded-full border border-[var(--border)] resize-none px-4 py-4 text-lg"
						placeholder="₹84 bus and ₹45 cab"
						value={text}
						disabled={busy}
						maxLength={500}
						onChange={(e) => setText(e.target.value)}
					/>
					<IconButton
						icon={expanded ? faCompress : faExpand}
						label={expanded ? "Collapse expense editor" : "Expand expense editor"}
						aria-expanded={expanded}
						onClick={() => setExpanded((v) => !v)}
						className="!h-14 !w-14 !text-xl"
					/>
					<IconButton
						className="!h-14 !w-14 !text-xl"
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
					className="ss-focus ss-pressable flex min-h-20 w-full items-center justify-center gap-4 rounded-3xl bg-[var(--accent)] px-6 py-4 text-xl font-semibold text-[var(--accent-fg)]"
				>
					<FontAwesomeIcon className="text-3xl" icon={listening ? faStop : faMicrophone} />{" "}
					{listening ? "Stop and save" : "Speak an expense"}
				</button>
				{listening && (
					<button
						className="ml-3 underline"
						type="button"
						onClick={() => {
							cancelCapture.current?.();
							setStatus("Cancelled.");
						}}
					>
						Cancel
					</button>
				)}
				<p className="mt-2 text-xs text-[var(--text-muted)]">
					Tap to send up to 30 seconds of audio to Google for transcription. Pause when finished to
					save.
				</p>
				<p role="status" className="mt-2 text-sm">
					{status}{" "}
					{undo && (
						<button className="underline" disabled={busy} onClick={() => void reverse()}>
							Undo
						</button>
					)}
				</p>
			</section>
			<section>
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h2 className="font-display text-xl">
						{day === summary?.todayDate ? "Today" : day} ·{" "}
						{formatPaise(rows.reduce((n, r) => n + r.amount_minor, 0))}
					</h2>
					<input
						type="date"
						aria-label="Expense day"
						value={day}
						onChange={(e) => setSelected(e.target.value)}
					/>
				</div>
				<div className="mt-3 grid gap-2">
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
							onDelete={() => void deleteExpense(row.id).catch(message)}
						/>
					))}
					{!rows.length && <p>No expenses for this day.</p>}
				</div>
			</section>
		</div>
	);
}
