/**
 * Saca un mensaje legible de cualquier cosa que llegue a un catch.
 * Evita el `catch (e: any)` repetido por todo el proyecto.
 */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;

  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }

  return fallback;
}
