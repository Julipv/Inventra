import { describe, expect, it } from "vitest";
import { detectServer, PASSWORD_GUIDES } from "./mailServer";

describe("PASSWORD_GUIDES", () => {
	it("tiene paso a paso para cada proveedor que se detecta, con enlaces https", () => {
		for (const email of ["a@gmail.com", "a@hotmail.com", "a@yahoo.com"]) {
			const label = detectServer(email)!.label as keyof typeof PASSWORD_GUIDES;
			expect(PASSWORD_GUIDES[label].steps.length).toBeGreaterThan(0);
		}
		for (const { steps } of Object.values(PASSWORD_GUIDES))
			for (const { link } of steps) if (link) expect(link).toMatch(/^https:\/\//);
	});
});

describe("detectServer", () => {
	it("reconoce Gmail, Outlook y Yahoo por el dominio", () => {
		expect(detectServer("Tienda@Gmail.com ")?.host).toBe("smtp.gmail.com");
		expect(detectServer("caja@hotmail.com")).toMatchObject({ host: "smtp-mail.outlook.com", port: 587, security: "STARTTLS" });
		expect(detectServer("caja@yahoo.com")?.port).toBe(465);
	});

	it("devuelve null para dominios propios o correos incompletos", () => {
		expect(detectServer("ventas@mitienda.co")).toBeNull();
		expect(detectServer("sin-arroba")).toBeNull();
		expect(detectServer("")).toBeNull();
	});
});
