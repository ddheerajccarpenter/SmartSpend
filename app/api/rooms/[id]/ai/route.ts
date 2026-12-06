import { z } from "zod";
import { uuidSchema } from "@/lib/finance/schemas";
import { getGeminiServerConfig } from "@/lib/gemini/env";
import { runRoomAiAssistant } from "@/lib/gemini/room-tools";
import { getAuthorizedRoom, RoomError } from "@/lib/rooms/store";
import { requireAuthenticatedRoute } from "@/lib/supabase/api-helpers";

type RouteParams = { params: Promise<{ id: string }> };

const promptSchema = z.object({
	prompt: z.string().trim().min(1, "Enter a Room question or shared expense note.").max(500),
});

export async function POST(request: Request, context: RouteParams) {
	const auth = await requireAuthenticatedRoute(request, {
		rateLimitScope: "ai_chat",
		op: "rooms.ai",
	});
	if (auth instanceof Response) return auth;

	const { id } = await context.params;
	if (!uuidSchema.safeParse(id).success) {
		return auth.json({ error: "Invalid Room ID." }, 400);
	}

	const body = await request.json().catch(() => null);
	const parsed = promptSchema.safeParse(body);
	if (!parsed.success) {
		return auth.json({ error: parsed.error.issues[0]?.message ?? "Invalid prompt." }, 400);
	}

	try {
		const view = await getAuthorizedRoom(id, auth.user.id);
		const reply = await runRoomAiAssistant({
			prompt: parsed.data.prompt,
			userId: auth.user.id,
			view,
			config: getGeminiServerConfig(),
		});
		return auth.json(reply);
	} catch (err) {
		if (err instanceof RoomError) return auth.json({ error: err.message }, err.status);
		return auth.json({ error: "Unable to process Room assistant request." }, 500);
	}
}
