"use client";

import { useState } from "react";

export default function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // navegadores sin permiso de portapapeles: el input de al lado
      // igual deja seleccionar y copiar a mano
    }
  }

  return (
    <div className="mt-3 flex gap-2">
      <input readOnly value={url} onFocus={(e) => e.target.select()} className="input font-mono text-sm" />
      <button onClick={copy} className="btn-secondary shrink-0">
        {copied ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}
