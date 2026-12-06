"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { SupabasePublicEnv } from "./env";

const DEFAULT_PUBLIC_ENV: SupabasePublicEnv = {
	configured: false,
	url: "",
	publishableKey: "",
};

const SupabaseConfigContext = createContext<SupabasePublicEnv>(DEFAULT_PUBLIC_ENV);

export function SupabaseConfigProvider({
	value,
	children,
}: Readonly<{
	value: SupabasePublicEnv;
	children: ReactNode;
}>) {
	return <SupabaseConfigContext.Provider value={value}>{children}</SupabaseConfigContext.Provider>;
}

export function useSupabasePublicEnv(): SupabasePublicEnv {
	return useContext(SupabaseConfigContext);
}
