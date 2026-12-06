import { expect, it } from "vite-plus/test";
import { GET as sitemap } from "@/app/sitemap.xml/route";
import { GET as robots } from "@/app/robots.txt/route";
it("lists only public pages under the deployment origin", async () => {
	const req = new Request("https://site.example/sitemap.xml"),
		xml = await sitemap(req).text();
	expect(xml).toContain("https://site.example/expense-guide");
	expect(xml).toContain("/privacy");
	expect(xml).not.toMatch(/\/budget|\/auth|\/home|\/api/);
	expect(await robots(req).text()).toContain("Sitemap: https://site.example/sitemap.xml");
});
