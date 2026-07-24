import type { Config } from "tailwindcss";

// Paleta Laboratoria: amarillo + negro sobre blanco.
//
// El amarillo NUNCA lleva texto blanco encima (no pasa contraste): sobre
// amarillo siempre va negro. Los botones principales son negros con texto
// blanco, igual que en su web. El amarillo se usa para destacar.
//
// Si tienes el hex exacto de la marca, cambialo solo en brand.400 y en la
// variable --brand de globals.css.

const config: Config = {
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#FFE000",
          50: "#FFFDE7",
          100: "#FFF8B8",
          200: "#FFF07A",
          300: "#FFE93D",
          400: "#FFE000", // amarillo Laboratoria
          500: "#F0D000",
          600: "#C4AA00",
          700: "#8A7800",
        },
        ink: {
          50: "#FAFAFA",
          100: "#F2F2F2",
          200: "#E4E4E4",
          300: "#CFCFCF",
          400: "#A0A0A0",
          500: "#6E6E6E",
          600: "#4A4A4A",
          700: "#2E2E2E",
          800: "#171717",
          900: "#000000",
        },
        // Estados de correccion: se mantienen verde/rojo porque aqui el color
        // comunica algo funcional, no decorativo.
        success: {
          50: "#ECFDF3",
          100: "#D1FADF",
          200: "#A6F4C5",
          500: "#12B76A",
          600: "#039855",
          700: "#027A48",
          800: "#05603A",
        },
        danger: {
          50: "#FEF3F2",
          100: "#FEE4E2",
          200: "#FECDCA",
          500: "#F04438",
          600: "#D92D20",
          700: "#B42318",
          800: "#912018",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,0,0,.04), 0 10px 28px -18px rgba(0,0,0,.25)",
      },
    },
  },
  plugins: [],
};
export default config;
