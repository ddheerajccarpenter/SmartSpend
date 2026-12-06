"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useIsViewportActive } from "@/components/DeviceViewportSwitch";
import type { ExpenseCategory } from "@/lib/finance/categories";
import type { AskOutput, ObservationsOutput } from "@/lib/gemini/schemas";

export type ExpensePrefillDraft = {
	amount?: string;
	description?: string;
	category?: ExpenseCategory;
	expenseDate?: string;
	transcript?: string | null;
};

export type ChatTurn = {
	id: string;
	role: "user" | "assistant";
	content: string;
	highlights?: string[];
};

export type SnapshotMeta = {
	createdAt?: string;
	periodStart?: string;
	periodEnd?: string;
	cached?: boolean;
	fallbackUsed?: boolean;
};

export function useInsightsAi(periodMonth: string, ready: boolean, _revision: string) {
	const viewportActive = useIsViewportActive();
	const [observations, setObservations] = useState<ObservationsOutput | null>(null);
	const [snapshotMeta, setSnapshotMeta] = useState<SnapshotMeta | null>(null);
	const [observationsLoading, setObservationsLoading] = useState(false);
	const [observationsError, setObservationsError] = useState<string | null>(null);

	const [messages, setMessages] = useState<ChatTurn[]>([]);
	const [asking, setAsking] = useState(false);
	const [askError, setAskError] = useState<string | null>(null);

	const askAbortRef = useRef<AbortController | null>(null);
	const mountedRef = useRef(true);
	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
			askAbortRef.current?.abort();
		};
	}, []);

	const generateObservations = useCallback(
		async (forceRefresh = false) => {
			setObservationsLoading(true);
			setObservationsError(null);
			try {
				const res = await fetch("/api/ai/insights", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						mode: "observations",
						periodMonth,
						refresh: forceRefresh || undefined,
					}),
				});
				const payload = (await res.json().catch(() => ({}))) as Partial<ObservationsOutput> &
					SnapshotMeta & { error?: string };
				if (!res.ok || !payload.observations) {
					if (mountedRef.current) {
						setObservationsError(payload.error || "Unable to load spending observations.");
					}
					return;
				}
				if (mountedRef.current) {
					setObservations({
						headline: payload.headline ?? "Weekly spending observations",
						observations: payload.observations,
					});
					setSnapshotMeta({
						createdAt: payload.createdAt,
						periodStart: payload.periodStart,
						periodEnd: payload.periodEnd,
						cached: payload.cached,
						fallbackUsed: payload.fallbackUsed,
					});
				}
			} catch {
				if (mountedRef.current) {
					setObservationsError("Unable to reach assistant right now.");
				}
			} finally {
				if (mountedRef.current) {
					setObservationsLoading(false);
				}
			}
		},
		[periodMonth],
	);

	// On Insights mount, first read cached weekly snapshot & persisted chat history cleanly.
	// Only trigger weekly generation if no ready snapshot exists yet for this calendar week.
	useEffect(() => {
		if (!viewportActive) return;
		let cancelled = false;

		async function hydrateInsights() {
			setObservationsError(null);
			if (!ready) {
				setObservations(null);
				setSnapshotMeta(null);
			}
			try {
				const res = await fetch(`/api/ai/insights?month=${encodeURIComponent(periodMonth)}`, {
					method: "GET",
					cache: "no-store",
				});
				const data = (await res.json().catch(() => ({}))) as {
					snapshot?: (ObservationsOutput & SnapshotMeta) | null;
					chatHistory?: ChatTurn[];
				};
				if (cancelled || !mountedRef.current) return;

				if (Array.isArray(data.chatHistory)) {
					setMessages(data.chatHistory);
				}

				if (data.snapshot?.observations?.length) {
					setObservations({
						headline: data.snapshot.headline ?? "Weekly spending observations",
						observations: data.snapshot.observations,
					});
					setSnapshotMeta({
						createdAt: data.snapshot.createdAt,
						periodStart: data.snapshot.periodStart,
						periodEnd: data.snapshot.periodEnd,
						cached: true,
					});
					return;
				}
			} catch {
				// Fall through cleanly if GET failed.
			}

			if (!cancelled && ready) {
				await generateObservations(false);
			}
		}

		void hydrateInsights();
		return () => {
			cancelled = true;
		};
	}, [ready, periodMonth, viewportActive, generateObservations]);

	const loadObservations = useCallback(() => {
		return generateObservations(true);
	}, [generateObservations]);

	const cancelAsk = useCallback(() => {
		askAbortRef.current?.abort();
		askAbortRef.current = null;
		setAsking(false);
	}, []);

	const clearChatHistory = useCallback(async () => {
		setAskError(null);
		await fetch("/api/ai/insights", { method: "DELETE" }).catch(() => undefined);
		if (mountedRef.current) {
			setMessages([]);
		}
	}, []);

	const askQuestion = useCallback(
		async (questionText: string) => {
			const trimmed = questionText.trim();
			if (!trimmed || asking) return false;

			askAbortRef.current?.abort();
			const controller = new AbortController();
			askAbortRef.current = controller;

			setAskError(null);
			const userTurn: ChatTurn = {
				id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
				role: "user",
				content: trimmed,
			};
			setMessages((prev) => [...prev, userTurn]);
			setAsking(true);

			try {
				const res = await fetch("/api/ai/insights", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					signal: controller.signal,
					body: JSON.stringify({ mode: "ask", periodMonth, question: trimmed }),
				});
				const payload = (await res.json().catch(() => ({}))) as Partial<AskOutput> & {
					error?: string;
				};
				if (!res.ok || !payload.answer) {
					setAskError(payload.error || "Unable to answer that question right now.");
					return false;
				}
				const assistantTurn: ChatTurn = {
					id: `assistant-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
					role: "assistant",
					content: payload.answer,
					highlights: Array.isArray(payload.highlights) ? payload.highlights : undefined,
				};
				setMessages((prev) => [...prev, assistantTurn]);
				return true;
			} catch (err) {
				if (err instanceof DOMException && err.name === "AbortError") {
					setAskError("Request cancelled.");
					return false;
				}
				setAskError("Unable to reach assistant right now.");
				return false;
			} finally {
				if (askAbortRef.current === controller) {
					askAbortRef.current = null;
				}
				if (mountedRef.current) {
					setAsking(false);
				}
			}
		},
		[asking, periodMonth],
	);

	return {
		observations,
		snapshotMeta,
		observationsLoading,
		observationsError,
		loadObservations,
		messages,
		asking,
		askError,
		askQuestion,
		cancelAsk,
		clearChatHistory,
	};
}
