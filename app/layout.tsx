import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

// DM Sans: grotesca geometrica, la mas parecida entre las libres al tipo que
// usa Laboratoria en su web. Va como archivo local para que el proyecto
// compile aunque manana no haya buen internet en la sala.
const dmSans = localFont({
  src: "./fonts/DMSans.woff2",
  variable: "--font-sans",
  weight: "100 1000",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Cuestionarios | Laboratoria",
  description: "Practica de certificaciones para las sesiones de Laboratoria",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={dmSans.variable}>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
