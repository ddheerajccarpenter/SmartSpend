import { NextResponse } from "next/server";
import { createRouteHandlerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
	const { supabase, applyCookies } = createRouteHandlerSupabaseClient(request);
	if (supabase) {
		await supabase.auth.signOut();
	}
	return applyCookies(NextResponse.json({ ok: true }));
}
