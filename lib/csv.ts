import "server-only";

/** Arma un CSV valido a partir de encabezados y filas, con comillas donde hace falta. */
export function toCsv(headers: string[], rows: string[][]): string {
  const escape = (value: string) => {
    const text = value ?? "";
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const lines = [headers, ...rows].map((row) => row.map(escape).join(","));
  // CRLF: es lo que Excel espera en Windows
  return lines.join("\r\n");
}
