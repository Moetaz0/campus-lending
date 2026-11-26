/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Atkinson Hyperlegible"', "system-ui", "sans-serif"],
        pixel: ["Silkscreen", "ui-monospace", "monospace"],
      },
      colors: {
        ink: "#1a2238",
        chalk: "#edf1f6",
        navy: "#141a33",
        brand: { DEFAULT: "#3355e6", dark: "#2440b8", soft: "#e3e9ff" },
        lime: "#9be15d",
        line: "#cfd7e4",
        muted: "#55607a",
      },
    },
  },
  plugins: [],
};
