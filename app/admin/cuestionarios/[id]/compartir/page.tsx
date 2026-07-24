import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getQuizFull } from "@/lib/queries";
import CopyLink from "@/components/CopyLink";

export const dynamic = "force-dynamic";

export default async function CompartirPage({ params }: { params: { id: string } }) {
  const quiz = await getQuizFull(params.id);
  if (!quiz) notFound();

  // armamos la URL absoluta a partir del host real de la peticion, asi el QR
  // sirve tanto en localhost durante la prueba como en produccion
  const headerList = headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:3000";
  const protocol = headerList.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const url = `${protocol}://${host}/q/${quiz.slug}`;

  const qrDataUrl = await QRCode.toDataURL(url, {
    width: 640,
    margin: 1,
    color: { dark: "#1c2331", light: "#ffffff" },
  });

  return (
    <div className="mx-auto max-w-xl">
      <Link
        href={`/admin/cuestionarios/${quiz.id}`}
        className="text-sm text-ink-500 hover:text-ink-700 hover:underline"
      >
        ← {quiz.title}
      </Link>

      <div className="card mt-3 p-8 text-center">
        <p className="eyebrow">{quiz.certification}</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">{quiz.title}</h1>
        <p className="mt-1 text-sm text-ink-500">{quiz.session}</p>

        {!quiz.is_published && (
          <p className="mx-auto mt-5 max-w-sm rounded-xl bg-danger-50 p-3 text-sm font-semibold text-danger-700">
            Este cuestionario esta como borrador: las alumnas no podran entrar hasta que lo
            publiques.
          </p>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={qrDataUrl}
          alt={`Codigo QR para ${quiz.title}`}
          className="mx-auto mt-7 h-64 w-64 rounded-2xl border border-ink-200"
        />

        <p className="mt-6 text-sm text-ink-600">
          Proyecta esta pantalla y que escaneen el codigo, o comparte el link:
        </p>

        <CopyLink url={url} />
      </div>
    </div>
  );
}
