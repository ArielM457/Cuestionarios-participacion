// Auth minima para el panel admin: una sola contrasena compartida.
// No hay usuarios ni registro; es suficiente para una sesion de clase.
//
// La cookie no guarda la contrasena, guarda un hash de ella. Usa Web Crypto
// para que funcione tanto en el middleware (edge runtime) como en el servidor.

export const ADMIN_COOKIE = "lab_admin";

export async function sessionToken(): Promise<string> {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) {
    throw new Error("Falta ADMIN_PASSWORD en .env.local");
  }
  const data = new TextEncoder().encode(`lab-quiz::${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function isValidToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    const expected = await sessionToken();
    // comparacion de longitud constante
    if (token.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  } catch {
    return false;
  }
}
