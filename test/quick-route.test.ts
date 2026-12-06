import { expect, it, vi, beforeEach } from "vite-plus/test";
import { POST } from "@/app/api/expenses/quick/route";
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
