/**
 * Development-only preview flag for Phase 1 UI inspection.
 *
 * Never acts as an authentication bypass in production builds: when
 * `import.meta.env.DEV` is false (production worker output), protected
 * routes render an explicit Phase 2 authentication gate instead of app layouts.
 */
export function isDevUiPreviewEnabled(): boolean {
	return Boolean(import.meta.env?.DEV);
}
