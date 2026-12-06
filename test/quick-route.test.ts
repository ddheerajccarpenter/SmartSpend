import { expect, it, vi, beforeEach } from "vite-plus/test";
import { POST } from "@/app/api/expenses/quick/route";
import { POST as interpretPost } from "@/app/api/expenses/interpret/route";
import { POST as transcribePost } from "@/app/api/ai/transcribe/route";
const { rpc, authenticated } = vi.hoisted(() => ({ rpc: vi.fn(), authenticated: vi.fn() }));
vi.mock("@/lib/supabase/api-helpers", async (importOriginal) => ({
	...(await importOriginal<object>()),
	requireAuthenticatedRoute: authenticated,
}));
const req = (text: string, retry = false) =>
	new Request("https://smartspend.test/api/expenses/quick", {
		method: "POST",
		body: JSON.stringify({
			requestId: "cc01146b-413d-4830-a929-5ddfe605ab95",
			source: "ai_text",
			text,
			retry,
		}),
	});
beforeEach(() => {
	rpc.mockReset();
	authenticated.mockResolvedValue({
		user: { id: "test-user" },
		json: (body: unknown, status = 200) => Response.json(body, { status }),
		supabase: {
			rpc,
			from: () => ({
				select: () => ({
					eq: () => ({ single: async () => ({ data: { timezone: "Asia/Kolkata" } }) }),
				}),
			}),
		},
	});
});
it("submits the two parsed records in a single database call", async () => {
	rpc.mockResolvedValue({ data: { count: 2, undone: false } });
	const response = await POST(req("84 bus and 45 for cab"));
	expect(response.status).toBe(200);
	expect(rpc).toHaveBeenCalledTimes(1);
	expect(rpc.mock.calls[0][1].p_rows.map((r: { amountMinor: number }) => r.amountMinor)).toEqual([
		8400, 4500,
	]);
});
it("preserves a failed write as an error", async () => {
	rpc.mockResolvedValue({ error: { code: "08006" } });
	expect((await POST(req("84 bus"))).status).toBe(500);
});
it("asks for a missing amount without a write", async () => {
	expect((await POST(req("spent some money on travel"))).status).toBe(422);
	expect(rpc).not.toHaveBeenCalled();
});
it("returns the existing receipt before contacting the provider on retry", async () => {
	rpc.mockResolvedValue({ data: { count: 1, undone: false } });
	expect((await POST(req("Paid Rahul 500", true))).status).toBe(200);
	expect(rpc.mock.calls[0][1].p_rows).toBe(null);
});
it("requires an authenticated session", async () => {
	authenticated.mockResolvedValue(
		Response.json({ error: "Authentication required." }, { status: 401 }),
	);
	expect((await POST(req("84 bus"))).status).toBe(401);
	expect(rpc).not.toHaveBeenCalled();
});

it("falls back to deterministic voice parsing when Gemini is unconfigured", async () => {
	rpc.mockResolvedValue({ data: { count: 2, undone: false } });
	const voiceReq = new Request("https://smartspend.test/api/expenses/quick", {
		method: "POST",
		body: JSON.stringify({
			requestId: "cc01146b-413d-4830-a929-5ddfe605ab95",
			source: "ai_voice",
			text: "84 rupees for bus and 45 for cab",
		}),
	});
	const res = await POST(voiceReq);
	expect(res.status).toBe(200);
	expect(rpc).toHaveBeenCalledTimes(1);
});

it("interprets notes via /api/expenses/interpret without writing to the database", async () => {
	authenticated.mockResolvedValue({
		user: { id: "test-user" },
		json: (body: unknown, status = 200) => Response.json(body, { status }),
		supabase: {
			from: () => ({
				select: () => ({
					eq: () => ({ maybeSingle: async () => ({ data: { timezone: "Asia/Kolkata" } }) }),
				}),
			}),
		},
	});
	const res = await interpretPost(
		new Request("https://smartspend.test/api/expenses/interpret", {
			method: "POST",
			body: JSON.stringify({ text: "₹84 bus and ₹45 cab" }),
		}),
	);
	expect(res.status).toBe(200);
	const body = (await res.json()) as { items: Array<{ amountMinor: number }> };
	expect(body.items.map((x) => x.amountMinor)).toEqual([8400, 4500]);
});

it("validates audio format and minimum size on /api/ai/transcribe", async () => {
	const badMime = await transcribePost(
		new Request("https://smartspend.test/api/ai/transcribe", {
			method: "POST",
			headers: { "Content-Type": "text/plain" },
			body: "hello",
		}),
	);
	expect(badMime.status).toBe(415);

	const tooSmall = await transcribePost(
		new Request("https://smartspend.test/api/ai/transcribe", {
			method: "POST",
			headers: { "Content-Type": "audio/webm;codecs=opus" },
			body: new Uint8Array(10),
		}),
	);
	expect(tooSmall.status).toBe(400);
});
