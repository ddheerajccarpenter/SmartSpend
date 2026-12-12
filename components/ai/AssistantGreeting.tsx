"use client";

import { faVolumeHigh, faVolumeXmark, faXmark } from "@fortawesome/free-solid-svg-icons";
import { useCallback, useEffect, useRef, useState } from "react";

import { GlassCard } from "@/components/liquid-glass";
import { IconButton } from "@/components/ui/Buttons";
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
		<GlassCard
			role="region"
			aria-label="Daily SmartSpend summary greeting"
			className="ss-row-enter flex items-center justify-between gap-2 rounded-3xl p-3 sm:gap-3 sm:p-4 text-sm [overflow-wrap:anywhere]"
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
				<IconButton
					icon={speaking ? faVolumeXmark : faVolumeHigh}
					label={speaking ? "Stop spoken greeting" : "Play spoken greeting"}
					size="sm"
					variant="ghost"
					onClick={() => {
						if (speaking && typeof window !== "undefined" && "speechSynthesis" in window) {
							window.speechSynthesis.cancel();
							setSpeaking(false);
							return;
						}
						if (!preferences.spokenGreetingEnabled) {
							void updatePreferences({ spokenGreetingEnabled: true }).catch(() => undefined);
						}
						spokenOnceRef.current = `${summary.profile.id}:${summary.todayDate}`;
						speakGreeting(greeting);
					}}
				/>
				<IconButton
					icon={faXmark}
					label="Enable quiet mode and hide greetings"
					size="sm"
					variant="ghost"
					onClick={() => void updatePreferences({ quietMode: true }).catch(() => undefined)}
				/>
			</div>
		</GlassCard>
	);
}
