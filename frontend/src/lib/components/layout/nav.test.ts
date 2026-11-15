import { describe, expect, it } from "vitest";
import { homeFor, navFor } from "./nav";

describe("homeFor", () => {
	it("sends each role to a page it can open", () => {
		expect(homeFor("ADMIN")).toBe("/dashboard");
		expect(homeFor("SUPERVISOR")).toBe("/dashboard");
		expect(homeFor("CASHIER")).toBe("/pos");
		expect(homeFor("BILLETERA")).toBe("/pos");
		expect(homeFor("WORKER")).toBe("/inventory");
		for (const role of ["ADMIN", "SUPERVISOR", "CASHIER", "BILLETERA", "WORKER"] as const) {
			expect(navFor(role).map((item) => item.href)).toContain(homeFor(role));
		}
	});
});
