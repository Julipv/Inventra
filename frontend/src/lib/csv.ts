// Exporta una tabla a un archivo que Excel abre directo: CSV con ";" y BOM UTF-8, que es lo que
// espera Excel en español (la coma es el separador decimal).
export type Cell = string | number | null | undefined;

const formatCell = (value: Cell) => {
	if (value == null) return "";
	const text = typeof value === "number" ? String(Math.round(value * 100) / 100).replace(".", ",") : value;
	return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export const toCsv = (headers: string[], rows: Cell[][]) =>
	[headers, ...rows].map((row) => row.map(formatCell).join(";")).join("\r\n");

export function downloadCsv(filename: string, headers: string[], rows: Cell[][]) {
	const blob = new Blob(["﻿" + toCsv(headers, rows)], { type: "text/csv;charset=utf-8" });
	const url = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = url;
	link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
	document.body.append(link);
	link.click();
	link.remove();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}
