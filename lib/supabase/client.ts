"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SupabasePublicEnv } from "./env";

let cachedKey = "";
let cachedClient: SupabaseClient | null = null;

/**
 * Returns a singleton browser Supabase client for PKCE OAuth and email/password auth.
 */
export function getBrowserSupabaseClient(env: SupabasePublicEnv): SupabaseClient | null {
	if (!env.configured) return null;
	const cacheKey = `${env.url}::${env.publishableKey}`;
	if (!cachedClient || cachedKey !== cacheKey) {
		cachedClient = createBrowserClient(env.url, env.publishableKey);
		cachedKey = cacheKey;
	}
	return cachedClient;
}

export function resetBrowserSupabaseClientCache(): void {
	cachedClient = null;
	cachedKey = "";
}
