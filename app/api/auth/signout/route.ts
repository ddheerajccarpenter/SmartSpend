import { NextResponse } from "next/server";
import { isSameOriginRequest } from "@/lib/supabase/api-helpers";
import { createRouteHandlerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
	if (!isSameOriginRequest(request)) {
		return NextResponse.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
	}
	const { supabase, applyCookies } = createRouteHandlerSupabaseClient(request);
	if (supabase) {
		await supabase.auth.signOut();
	}
	return applyCookies(NextResponse.json({ ok: true }));
}
