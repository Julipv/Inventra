import { describe, expect, it } from "vitest";
import { detectServer } from "./mailServer";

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
