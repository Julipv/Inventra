// Imprime un solo elemento en un iframe aparte, con los estilos de la app. A diferencia de
// window.print() sobre la pantalla, el contenido fluye a varias hojas si es largo y el título
// del documento queda como nombre sugerido al guardar en PDF.
export function printElement(element: HTMLElement, title: string): Promise<void> {
	return new Promise((resolve, reject) => {
		const frame = document.createElement("iframe");
		frame.setAttribute("aria-hidden", "true");
		frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
		document.body.append(frame);

		const doc = frame.contentDocument;
		const win = frame.contentWindow;
		if (!doc || !win) {
			frame.remove();
			reject(new Error("No se pudo preparar la impresión"));
			return;
		}

		const styles = [...document.querySelectorAll('style, link[rel="stylesheet"]')].map((node) => node.outerHTML).join("");
		doc.open();
		doc.write(
			`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>${styles}` +
				`<style>.print-receipt{position:static!important;visibility:visible!important}body{overflow:visible!important;background:#fff}</style>` +
				`</head><body>${element.outerHTML}</body></html>`,
		);
		doc.close();

		const cleanup = () => setTimeout(() => frame.remove(), 1000);
		const run = () => {
			try {
				win.focus();
				win.print();
				resolve();
			} catch (err) {
				reject(err instanceof Error ? err : new Error("No se pudo imprimir"));
			} finally {
				cleanup();
			}
		};
		// Espera a que carguen las hojas de estilo y las fuentes antes de abrir el diálogo.
		if (doc.readyState === "complete") setTimeout(run, 150);
		else win.addEventListener("load", () => setTimeout(run, 150), { once: true });
	});
}

const escapeHtml = (text: string) =>
	text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
