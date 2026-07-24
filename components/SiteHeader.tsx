import Link from "next/link";

/** Marca en texto, al estilo del wordmark de Laboratoria. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-bold tracking-tight ${className}`}>
      <span className="text-ink-400">‹</span> Laboratoria{" "}
      <span className="text-ink-400">›</span>
    </span>
  );
}

/** Cabecera de las pantallas publicas (las que ven las alumnas). */
export default function SiteHeader({ right }: { right?: React.ReactNode }) {
  return (
    <header className="border-b border-ink-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
        <Link href="/" className="text-lg">
          <Wordmark />
        </Link>
        {right}
      </div>
    </header>
  );
}
