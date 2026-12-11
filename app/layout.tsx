import "@/lib/fontawesome";
import "@fortawesome/fontawesome-svg-core/styles.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SupabaseConfigProvider } from "@/lib/supabase/config-context";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { THEME_INIT_SCRIPT, ThemeProvider } from "@/lib/theme";
import "./globals.css";
import { ClipboardScope } from "@/components/ClipboardScope";
import { GlassStyles } from "@/components/liquid-glass";
import { ToastViewport } from "@/components/ui/Toast";
import { GlassPerfProvider } from "@/lib/glass-perf";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "SmartSpend",
	description: "Track expenses. Plan your budget. Spend with clarity.",
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
	const supabasePublicEnv = getSupabasePublicEnv();

	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
			</head>
			<body className="antialiased" suppressHydrationWarning>
				<GlassStyles />
				<ClipboardScope />
				<ThemeProvider>
					<GlassPerfProvider>
						<SupabaseConfigProvider value={supabasePublicEnv}>{children}</SupabaseConfigProvider>
						<ToastViewport />
					</GlassPerfProvider>
				</ThemeProvider>
			</body>
		</html>
	);
}
