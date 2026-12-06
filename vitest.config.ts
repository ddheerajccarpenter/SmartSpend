import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [react()],
	resolve: {
		alias: {
			"@": fileURLToPath(new URL(".", import.meta.url)),
			"next/server": "vinext/shims/server",
			"next/headers": "vinext/shims/headers",
			"cloudflare:workers": fileURLToPath(
				new URL("./test/mocks/cloudflare-workers.ts", import.meta.url),
			),
		},
	},
});
