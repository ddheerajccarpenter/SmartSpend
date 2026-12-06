import { z } from "zod";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

const sessionActionSchema = z.object({
	scope: z.enum(["local", "others", "global"]),
});

export async function POST(request: Request) {
	const auth = await requireAuthenticatedRoute(request, {
		strictAuth: true,
		rateLimitScope: "account_sensitive",
		op: "account.sessions",
	});
	if (auth instanceof Response) return auth;

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return auth.json({ error: "Invalid JSON body." }, 400);
	}

	const parsed = sessionActionSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: "Invalid session action." }, 400);
	}

	const { error } = await auth.supabase.auth.signOut({ scope: parsed.data.scope });
	if (error) {
		return auth.json({ error: error.message || "Unable to update sessions." }, 500);
	}

	return auth.json({
		ok: true,
		signedOutCurrent: parsed.data.scope !== "others",
		message:
			parsed.data.scope === "others"
				? "All other devices have been signed out."
				: parsed.data.scope === "global"
					? "Signed out of all devices."
					: "Signed out of this device.",
	});
}
