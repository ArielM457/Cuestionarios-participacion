"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Link from "next/link";
import { errorMessage } from "@/lib/errors";
import { Wordmark } from "@/components/SiteHeader";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/admin";

  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No pudimos iniciar sesion.");

      router.push(next);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e, "No pudimos iniciar sesion."));
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm items-center px-5">
      <form onSubmit={handleSubmit} className="card w-full p-7">
        <Wordmark className="text-lg" />
        <h1 className="mt-3 text-2xl font-bold tracking-tight">
          Panel de <span className="highlight">facilitadoras</span>
        </h1>
        <p className="mt-2 text-sm text-ink-600">
          Entra con la contrasena compartida del equipo.
        </p>

        <div className="mt-6">
          <label htmlFor="password" className="label">
            Contrasena
          </label>
          <input
            id="password"
            type="password"
            className="input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
          />
        </div>

        {error && <p className="mt-3 text-sm font-semibold text-danger-700">{error}</p>}

        <button type="submit" className="btn-primary mt-6 w-full" disabled={loading}>
          {loading ? "Entrando…" : "Entrar"}
        </button>

        <p className="mt-5 text-center text-sm text-ink-500">
          Eres alumna?{" "}
          <Link href="/cuestionarios" className="font-bold text-ink-900 underline">
            Entra por aqui
          </Link>
        </p>
      </form>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
