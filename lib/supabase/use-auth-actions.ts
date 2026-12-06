"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { sanitizeRedirectPath } from "@/lib/finance/schemas";
import { getBrowserSupabaseClient } from "@/lib/supabase/client";
import { useSupabasePublicEnv } from "@/lib/supabase/config-context";

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
	oauth_cancelled: "Google sign-in was cancelled or did not return an authorization code.",
	oauth_exchange_failed: "Unable to complete Google sign-in. Please try again.",
	unverified_session: "Session verification failed. Please sign in again.",
	supabase_unconfigured: "Authentication service configuration is missing in this environment.",
};

export function useSupabaseAuthActions() {
	const router = useRouter();
	const supabaseEnv = useSupabasePublicEnv();
	const [safeNext, setSafeNext] = useState("/home");
	const [busy, setBusy] = useState(false);
	const [authError, setAuthError] = useState<string | null>(null);
	const [infoMessage, setInfoMessage] = useState<string | null>(null);

	useEffect(() => {
		if (typeof window === "undefined") return;
		const params = new URLSearchParams(window.location.search);
		setSafeNext(sanitizeRedirectPath(params.get("next"), "/home"));
		const errCode = params.get("error");
		if (errCode && OAUTH_ERROR_MESSAGES[errCode]) {
			setAuthError(OAUTH_ERROR_MESSAGES[errCode]);
		}
	}, []);

	const signInWithGoogle = useCallback(async () => {
		setAuthError(null);
		setInfoMessage(null);
		const supabase = getBrowserSupabaseClient(supabaseEnv);
		if (!supabase) {
			setAuthError("Authentication service is not configured yet.");
			return;
		}
		setBusy(true);
		try {
			const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
			const { error } = await supabase.auth.signInWithOAuth({
				provider: "google",
				options: { redirectTo },
			});
			if (error) {
				setAuthError(error.message);
				setBusy(false);
			}
		} catch {
			setAuthError("Unable to start Google sign-in.");
			setBusy(false);
		}
	}, [safeNext, supabaseEnv]);

	const submitEmailAuth = useCallback(
		async (mode: "signin" | "signup", email: string, password: string) => {
			setAuthError(null);
			setInfoMessage(null);
			const supabase = getBrowserSupabaseClient(supabaseEnv);
			if (!supabase) {
				setAuthError("Authentication service is not configured yet.");
				return;
			}
			if (password.length < 6) {
				setAuthError("Password must be at least 6 characters.");
				return;
			}
			setBusy(true);
			try {
				if (mode === "signin") {
					const { data, error } = await supabase.auth.signInWithPassword({
						email: email.trim(),
						password,
					});
					if (error) {
						setAuthError(error.message);
						return;
					}
					if (data.session) {
						await fetch("/api/auth/ensure-profile", { method: "POST" }).catch(() => undefined);
						router.replace(safeNext);
						router.refresh();
					}
				} else {
					const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}`;
					const { data, error } = await supabase.auth.signUp({
						email: email.trim(),
						password,
						options: { emailRedirectTo },
					});
					if (error) {
						setAuthError(error.message);
						return;
					}
					if (data.session) {
						await fetch("/api/auth/ensure-profile", { method: "POST" }).catch(() => undefined);
						router.replace(safeNext);
						router.refresh();
					} else if (data.user) {
						setInfoMessage(
							"Account created. Check your email inbox to verify your address before signing in.",
						);
					}
				}
			} catch {
				setAuthError("Authentication request failed. Please try again.");
			} finally {
				setBusy(false);
			}
		},
		[router, safeNext, supabaseEnv],
	);

	const sendPasswordReset = useCallback(
		async (email: string) => {
			setAuthError(null);
			setInfoMessage(null);
			const supabase = getBrowserSupabaseClient(supabaseEnv);
			if (!supabase) {
				setAuthError("Authentication service is not configured yet.");
				return;
			}
			setBusy(true);
			try {
				const redirectTo = `${window.location.origin}/auth/callback?next=/settings`;
				const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
				if (error) {
					setAuthError(error.message);
				} else {
					setInfoMessage("Password reset link sent if an account exists for that email.");
				}
			} catch {
				setAuthError("Unable to send password reset email.");
			} finally {
				setBusy(false);
			}
		},
		[supabaseEnv],
	);

	return {
		configured: supabaseEnv.configured,
		busy,
		authError,
		infoMessage,
		clearMessages: () => {
			setAuthError(null);
			setInfoMessage(null);
		},
		signInWithGoogle,
		submitEmailAuth,
		sendPasswordReset,
	};
}
