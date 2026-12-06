import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig(({ mode }) => ({
	worker: defineWorker({
		name: "smartspend",
		entrypoint: "vinext/server/fetch-handler",
		compatibilityDate: "2026-11-27",
		compatibilityFlags: ["nodejs_compat"],
		assets: {
			htmlHandling: "none",
			notFoundHandling: "none",
			runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
		},
		env: {
			ASSETS: bindings.assets(),
			...(mode === "development"
				? {
						SUPABASE_URL: bindings.secret(),
						SUPABASE_PUBLISHABLE_KEY: bindings.secret(),
						GEMINI_API_KEY: bindings.secret(),
						GEMINI_MODEL: bindings.secret(),
					}
				: {}),
		},
	}),
}));
