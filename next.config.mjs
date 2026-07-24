/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Next.js guarda en el navegador la respuesta de las paginas dinamicas
    // hasta 30s despues de visitarlas (Router Cache), incluso con
    // `dynamic = "force-dynamic"` en la pagina. Eso hacia que, justo despues
    // de crear o publicar un cuestionario, la lista siguiera mostrando el
    // estado de antes al navegar con un link. En 0 pide datos frescos en
    // cada navegacion, que es lo que necesitamos en un panel que cambia
    // todo el tiempo durante una sesion en vivo.
    staleTimes: {
      dynamic: 0,
    },
  },
};

export default nextConfig;
