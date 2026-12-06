export type OperationLogEntry = {
	requestId: string;
	op: string;
	status: number;
	durationMs: number;
	code?: string;
};

const SENSITIVE_KEY_PATTERN =
	/(token|secret|password|authorization|cookie|apiKey|gemini|supabase)/i;

export function getRequestId(request?: Request): string {
	const incoming = request?.headers.get("x-request-id")?.trim();
	if (incoming && /^[a-zA-Z0-9._-]{8,64}$/.test(incoming)) {
		return incoming;
	}
	if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
		return crypto.randomUUID();
	}
	return `req-${Date.now()}`;
}

export function sanitizeDiagnosticCode(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	const trimmed = value.trim();
	if (!trimmed || SENSITIVE_KEY_PATTERN.test(trimmed)) return undefined;
	return trimmed.slice(0, 48);
}

/**
 * Emits privacy-safe structured telemetry without PII, tokens, keys, or financial payloads.
 */
export function logOperation(entry: OperationLogEntry): void {
	if (typeof process !== "undefined" && process.env?.NODE_ENV === "test") {
		return;
	}
	const record = {
		ts: new Date().toISOString(),
		requestId: entry.requestId,
		op: entry.op,
		status: entry.status,
		durationMs: Math.max(0, Math.round(entry.durationMs)),
		...(entry.code ? { code: entry.code } : {}),
	};
	if (entry.status >= 500) {
		console.error(JSON.stringify(record));
	} else if (entry.status === 429 || entry.status === 401 || entry.status === 403) {
		console.warn(JSON.stringify(record));
	}
}
