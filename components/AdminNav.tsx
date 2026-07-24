"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Wordmark } from "@/components/SiteHeader";

const LINKS = [
  { href: "/admin/nuevo", label: "Crear cuestionario" },
  { href: "/admin/cuestionarios", label: "Ver cuestionarios" },
  { href: "/admin/importar", label: "Importar archivo" },
];

export default function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();

  // en el login no mostramos el menu
  if (pathname === "/admin/login") return null;

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <header className="border-b-2 border-ink-900 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5">
        <Link href="/admin" className="flex items-center gap-2">
          <Wordmark />
          <span className="badge bg-brand-400 text-ink-900">Panel</span>
        </Link>

        <nav className="flex flex-1 flex-wrap items-center gap-1">
          {LINKS.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3.5 py-1.5 text-sm font-bold transition ${
                  active ? "bg-brand-400 text-ink-900" : "text-ink-600 hover:bg-ink-100"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1">
          <Link
            href="/cuestionarios"
            target="_blank"
            className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink-600 hover:bg-ink-100"
          >
            Ver como alumna ↗
          </Link>
          <button
            onClick={logout}
            className="rounded-full px-3.5 py-1.5 text-sm font-semibold text-ink-500 hover:bg-ink-100"
          >
            Salir
          </button>
        </div>
      </div>
    </header>
  );
}
