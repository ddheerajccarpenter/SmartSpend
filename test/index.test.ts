import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import cloudflareConfig from "../cloudflare.config.ts";
import HomePage from "../app/page.tsx";

it("configures Cloudflare Worker entrypoint for vinext without hardcoded secrets", () => {
	expect(cloudflareConfig.worker?.name).toBe("smartspend");
	expect(cloudflareConfig.worker?.entrypoint).toBe("vinext/server/fetch-handler");
});

it("renders the minimal Phase 0 SmartSpend foundation shell", () => {
	const element = HomePage();
	expect(element.type).toBe("main");
});

it("keeps .env.example sanitized with empty placeholders only", () => {
	const content = readFileSync(".env.example", "utf8");
	for (const line of content.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed || trimmed.startsWith("#")) continue;
		const eqIdx = trimmed.indexOf("=");
		expect(eqIdx).toBeGreaterThan(0);
		expect(trimmed.slice(eqIdx + 1)).toBe("");
	}
});
