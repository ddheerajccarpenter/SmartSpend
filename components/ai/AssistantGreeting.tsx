"use client";

import { faVolumeHigh, faVolumeXmark, faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useCallback, useEffect, useRef, useState } from "react";
import { useFinance } from "@/lib/finance/client-context";
import { buildContextualGreeting } from "@/lib/finance/greeting";

export function AssistantGreeting() {
	const { summary, preferences, updatePreferences } = useFinance();
	const [speaking, setSpeaking] = useState(false);
	const [speechBlocked, setSpeechBlocked] = useState(false);
	const spokenOnceRef = useRef<string>("");

	const greeting = summary ? buildContextualGreeting(summary) : "";
	const enabled = preferences.aiGreetingEnabled && !preferences.quietMode;

	const speakGreeting = useCallback(
		(text: string) => {
			if (typeof window === "undefined" || !("speechSynthesis" in window)) {
				setSpeechBlocked(true);
				return;
			}
			try {
				window.speechSynthesis.cancel();
				const utter = new SpeechSynthesisUtterance(text);
				utter.lang = preferences.aiResponseLanguage === "hi" ? "hi-IN" : "en-IN";
				utter.rate = 1.0;
				utter.onstart = () => {
					setSpeaking(true);
					setSpeechBlocked(false);
				};
				utter.onend = () => setSpeaking(false);
				utter.onerror = () => {
					setSpeaking(false);
					setSpeechBlocked(true);
				};
				window.speechSynthesis.speak(utter);
			} catch {
				setSpeaking(false);
				setSpeechBlocked(true);
			}
		},
		[preferences.aiResponseLanguage],
	);

	useEffect(() => {
		if (!enabled || !preferences.spokenGreetingEnabled || !greeting || !summary?.profile.id) {
			return;
		}
		const sessionKey = `${summary.profile.id}:${summary.todayDate}`;
		if (spokenOnceRef.current === sessionKey) return;
		spokenOnceRef.current = sessionKey;
		speakGreeting(greeting);
	}, [
		enabled,
		preferences.spokenGreetingEnabled,
		greeting,
		summary?.profile.id,
		summary?.todayDate,
		speakGreeting,
	]);

	useEffect(() => {
		return () => {
			if (typeof window !== "undefined" && "speechSynthesis" in window) {
				window.speechSynthesis.cancel();
			}
		};
	}, []);

	if (!summary || !enabled || !greeting) return null;

	return (
		<aside
			aria-label="Daily SmartSpend summary greeting"
			className="ss-row-enter ss-surface flex items-start justify-between gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs"
		>
			<div className="min-w-0 flex-1">
				<p className="leading-relaxed text-[var(--text)]">{greeting}</p>
				{speechBlocked ? (
					<p className="mt-1 text-[11px] text-[var(--text-muted)]">
						Browser audio playback needs a tap on the speaker button.
					</p>
				) : null}
			</div>
			<div className="flex shrink-0 items-center gap-1">
				<button
					type="button"
					onClick={() => {
						if (speaking && typeof window !== "undefined" && "speechSynthesis" in window) {
							window.speechSynthesis.cancel();
							setSpeaking(false);
							return;
						}
						if (!preferences.spokenGreetingEnabled) {
							void updatePreferences({ spokenGreetingEnabled: true }).catch(() => undefined);
						}
						speakGreeting(greeting);
					}}
					aria-label={speaking ? "Stop spoken greeting" : "Play spoken greeting"}
					className="ss-pressable ss-focus inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
				>
					<FontAwesomeIcon icon={speaking ? faVolumeXmark : faVolumeHigh} className="text-[11px]" />
				</button>
				<button
					type="button"
					onClick={() => void updatePreferences({ quietMode: true }).catch(() => undefined)}
					aria-label="Enable quiet mode and hide greetings"
					title="Hide greetings (re-enable in Settings)"
					className="ss-pressable ss-focus inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]"
				>
					<FontAwesomeIcon icon={faXmark} className="text-[11px]" />
				</button>
			</div>
		</aside>
	);
}
