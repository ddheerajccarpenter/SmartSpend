/**
 * Development-only preview flag for Phase 1 UI inspection.
 *
 * Never acts as an authentication bypass in production builds: when
 * `NODE_ENV === "production"`, protected routes render an explicit
 * Phase 2 authentication gate instead of app layouts.
 */
export function isDevUiPreviewEnabled(): boolean {
	return process.env.NODE_ENV !== "production";
}
