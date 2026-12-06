import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig(({ mode }) => ({
	worker: defineWorker({
		name: "smartspend",
		entrypoint: "vinext/server/fetch-handler",
		compatibilityDate: "2026-11-27",
		compatibilityFlags: ["nodejs_compat"],
		observability: {
			enabled: true,
			traces: {
				enabled: true,
			},
		},
		assets: {
			htmlHandling: "none",
			notFoundHandling: "none",
			runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
		},
		env: {
			ASSETS: bindings.assets(),
			SMARTSPEND_STATE: bindings.kv({
				id: "11ad2efbb05e43f4bf2f5e23a8072f7e",
			}),
			RL_EXPENSE_WRITE: bindings.rateLimit({
				namespace: "1001",
				simple: { limit: 30, period: 60 },
			}),
			RL_AI_CHAT: bindings.rateLimit({
				namespace: "1002",
				simple: { limit: 10, period: 60 },
			}),
			RL_VOICE: bindings.rateLimit({
				namespace: "1003",
				simple: { limit: 10, period: 60 },
			}),
			RL_EXPORT: bindings.rateLimit({
				namespace: "1004",
				simple: { limit: 5, period: 60 },
			}),
			...(mode === "development"
				? {
						SUPABASE_URL: bindings.secret(),
						SUPABASE_PUBLISHABLE_KEY: bindings.secret(),
						SUPABASE_SECRET_KEY: bindings.secret(),
						GEMINI_API_KEY: bindings.secret(),
						GEMINI_MODEL: bindings.secret(),
					}
				: {}),
		},
	}),
}));
