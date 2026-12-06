"use client";

import { useCallback, useEffect, useState } from "react";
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

export function useInsightsAi(periodMonth: string, ready: boolean, revision: string) {
	const viewportActive = useIsViewportActive();
	const [observations, setObservations] = useState<ObservationsOutput | null>(null);
	const [observationsLoading, setObservationsLoading] = useState(false);
	const [observationsError, setObservationsError] = useState<string | null>(null);

	const [messages, setMessages] = useState<ChatTurn[]>([]);
	const [asking, setAsking] = useState(false);
	const [askError, setAskError] = useState<string | null>(null);

	const loadObservations = useCallback(async () => {
		setObservationsLoading(true);
		setObservationsError(null);
		try {
			const res = await fetch("/api/ai/insights", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ mode: "observations", periodMonth }),
			});
			const payload = (await res.json().catch(() => ({}))) as Partial<ObservationsOutput> & {
				error?: string;
			};
			if (!res.ok || !payload.observations) {
				setObservationsError(payload.error || "Unable to load spending observations.");
				return;
			}
			setObservations({
				headline: payload.headline ?? "Monthly spending observations",
				observations: payload.observations,
			});
		} catch {
			setObservationsError("Unable to reach assistant right now.");
		} finally {
			setObservationsLoading(false);
		}
	}, [periodMonth]);

	useEffect(() => {
		if (!viewportActive) return;
		if (!ready) {
			setObservations(null);
			return;
		}
		void loadObservations();
	}, [ready, revision, loadObservations, viewportActive]);

	const askQuestion = useCallback(
		async (questionText: string) => {
			const trimmed = questionText.trim();
			if (!trimmed || asking) return false;

			setAskError(null);
			const userTurn: ChatTurn = {
				id: `user-${Date.now()}`,
				role: "user",
				content: trimmed,
			};
			setMessages((prev) => [...prev, userTurn]);
			setAsking(true);

			try {
				const res = await fetch("/api/ai/insights", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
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
					id: `assistant-${Date.now()}`,
					role: "assistant",
					content: payload.answer,
					highlights: Array.isArray(payload.highlights) ? payload.highlights : undefined,
				};
				setMessages((prev) => [...prev, assistantTurn]);
				return true;
			} catch {
				setAskError("Unable to reach assistant right now.");
				return false;
			} finally {
				setAsking(false);
			}
		},
		[asking, periodMonth],
	);

	return {
		observations,
		observationsLoading,
		observationsError,
		loadObservations,
		messages,
		asking,
		askError,
		askQuestion,
	};
}
