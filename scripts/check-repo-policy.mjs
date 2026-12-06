#!/usr/bin/env node
/**
 * SmartSpend Repository Safety Validator
 *
 * Audits staged changes, gitignore exclusions, and tracked files to prevent
 * private SQL scripts, private Markdown docs, environment files, and secrets
 * from being committed or pushed to GitHub.
 */

import { execFileSync } from "node:child_process";

function runGit(args, options = {}) {
	return execFileSync("git", args, {
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		...options,
	});
}

function isProhibitedSqlPath(filePath) {
	const normalized = filePath.replace(/\\/g, "/");
	return (
		normalized === "sql" ||
		normalized.startsWith("sql/") ||
		normalized.includes("/sql/") ||
		normalized.toLowerCase().endsWith(".sql")
	);
}

function isProhibitedMarkdownPath(filePath) {
	const normalized = filePath.replace(/\\/g, "/");
	return normalized.toLowerCase().endsWith(".md") && normalized !== "README.md";
}

function isProhibitedEnvOrSecretPath(filePath) {
	const normalized = filePath.replace(/\\/g, "/");
	const base = normalized.split("/").pop() ?? "";
	if (base === ".env.example") return false;
	if (base === ".env" || base.startsWith(".env.")) return true;
	if (base === ".dev.vars" || base.startsWith(".dev.vars.")) return true;
	if (base.endsWith(".pem") || base.endsWith(".key")) return true;
	return false;
}

function classifyProhibitedPath(filePath) {
	const reasons = [];
	if (isProhibitedSqlPath(filePath)) reasons.push("prohibited SQL file");
	if (isProhibitedMarkdownPath(filePath)) {
		reasons.push("prohibited Markdown file (only root README.md is allowed)");
	}
	if (isProhibitedEnvOrSecretPath(filePath)) {
		reasons.push("prohibited environment or private key file");
	}
	return reasons;
}

const CREDENTIAL_RULES = [
	{
		name: "Google/Gemini API key pattern",
		pattern: /AIza[0-9A-Za-z\-_]{20,}/,
	},
	{
		name: "Private key PEM block",
		pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/,
	},
	{
		name: "Supabase API key prefix",
		pattern: /\bsb_(?:secret|publishable)_[0-9A-Za-z_-]{12,}\b|\bsbp_[0-9a-fA-F]{20,}\b/,
	},
	{
		name: "JWT token pattern",
		pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
	},
	{
		name: "GitHub token pattern",
		pattern: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
	},
	{
		name: "Hardcoded sensitive assignment",
		pattern:
			/(?:GEMINI_API_KEY|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_PUBLISHABLE_KEY|CLOUDFLARE_API_TOKEN|DATABASE_URL)\s*[:=]\s*["']?(?!process\.env\b|env\.|import\.meta\.env\b)[A-Za-z0-9_\-./:+]{8,}/,
	},
];

function auditStagedFiles() {
	const raw = runGit(["diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]);
	const files = raw.split("\0").filter(Boolean);
	const violations = [];

	for (const filePath of files) {
		const reasons = classifyProhibitedPath(filePath);
		for (const reason of reasons) {
			violations.push(`${filePath}: ${reason}`);
		}
	}

	return { count: files.length, violations };
}

function auditStagedSecrets() {
	const diff = runGit(["diff", "--cached", "--unified=0", "--no-color"]);
	const violations = [];
	let currentFile = "<unknown>";

	for (const line of diff.split("\n")) {
		if (line.startsWith("+++ b/")) {
			currentFile = line.slice(6);
			continue;
		}
		if (!line.startsWith("+") || line.startsWith("+++ ")) {
			continue;
		}
		const addedContent = line.slice(1);
		if (currentFile === ".env.example") {
			// Ensure .env.example never carries non-empty values for keys.
			const eqIdx = addedContent.indexOf("=");
			if (
				!addedContent.trimStart().startsWith("#") &&
				eqIdx > 0 &&
				addedContent.slice(eqIdx + 1).trim().length > 0
			) {
				violations.push(`${currentFile}: non-empty placeholder value detected`);
			}
			continue;
		}
		for (const rule of CREDENTIAL_RULES) {
			if (rule.pattern.test(addedContent)) {
				violations.push(`${currentFile}: matched ${rule.name} (value redacted)`);
			}
		}
	}

	return violations;
}

function auditGitignoreRules() {
	const sampleProhibitedPaths = [
		"sql/first.sql",
		"sql/second.sql",
		"nested/test.sql",
		"appinfo.md",
		"about.md",
		"security.md",
		"how.md",
		"rulesforwindows.md",
		"docs/private.md",
		".env",
		".env.local",
		".dev.vars",
		".dev.vars.local",
		"private.pem",
		"private.key",
	];
	const unignored = [];

	for (const samplePath of sampleProhibitedPaths) {
		try {
			runGit(["check-ignore", "-q", "--no-index", samplePath]);
		} catch {
			unignored.push(samplePath);
		}
	}

	let readmeIgnored = false;
	try {
		runGit(["check-ignore", "-q", "--no-index", "README.md"]);
		readmeIgnored = true;
	} catch {
		readmeIgnored = false;
	}

	let envExampleIgnored = false;
	try {
		runGit(["check-ignore", "-q", "--no-index", ".env.example"]);
		envExampleIgnored = true;
	} catch {
		envExampleIgnored = false;
	}

	return { unignored, readmeIgnored, envExampleIgnored };
}

function auditTrackedFiles() {
	const raw = runGit(["ls-files", "-z"]);
	const files = raw.split("\0").filter(Boolean);
	const violations = [];

	for (const filePath of files) {
		const reasons = classifyProhibitedPath(filePath);
		for (const reason of reasons) {
			violations.push(`${filePath}: ${reason}`);
		}
	}

	return { count: files.length, violations };
}

function main() {
	try {
		runGit(["rev-parse", "--is-inside-work-tree"]);
	} catch {
		console.error("ERROR: Not inside a Git repository.");
		process.exit(1);
	}

	let failed = false;

	const staged = auditStagedFiles();
	console.log(`[1/4] Staged file policy audit (${staged.count} staged file(s))`);
	if (staged.violations.length > 0) {
		failed = true;
		for (const v of staged.violations) console.error(`  FAIL: ${v}`);
	} else {
		console.log("  PASS: No prohibited SQL, Markdown, or environment files staged.");
	}

	const secretViolations = auditStagedSecrets();
	console.log("[2/4] Staged diff credential scan");
	if (secretViolations.length > 0) {
		failed = true;
		for (const v of secretViolations) console.error(`  FAIL: ${v}`);
	} else {
		console.log("  PASS: No obvious credential patterns found in staged changes.");
	}

	const ignoreCheck = auditGitignoreRules();
	console.log("[3/4] .gitignore exclusion verification");
	if (
		ignoreCheck.unignored.length > 0 ||
		ignoreCheck.readmeIgnored ||
		ignoreCheck.envExampleIgnored
	) {
		failed = true;
		for (const p of ignoreCheck.unignored) {
			console.error(`  FAIL: Expected prohibited path to be gitignored: ${p}`);
		}
		if (ignoreCheck.readmeIgnored) {
			console.error("  FAIL: Root README.md is unexpectedly ignored by .gitignore.");
		}
		if (ignoreCheck.envExampleIgnored) {
			console.error("  FAIL: .env.example is unexpectedly ignored by .gitignore.");
		}
	} else {
		console.log(
			"  PASS: SQL, private Markdown, and secret exclusions are active; README.md and .env.example remain allowed.",
		);
	}

	const tracked = auditTrackedFiles();
	console.log(`[4/4] Tracked file audit (${tracked.count} tracked file(s))`);
	if (tracked.violations.length > 0) {
		failed = true;
		for (const v of tracked.violations) console.error(`  FAIL: ${v}`);
	} else {
		console.log("  PASS: No prohibited files are tracked in Git.");
	}

	if (failed) {
		console.error("\nRepository policy check FAILED.");
		process.exit(1);
	}

	console.log("\nRepository policy check PASSED.");
}

main();
