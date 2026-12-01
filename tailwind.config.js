/** @type {import('tailwindcss').Config} */
// Tailwind only styles the React pages in app.html (legal pages and the
// TapShot microsite). The homepage has its own stylesheet, src/home/theme.css,
// and these tokens mirror it.
export default {
  content: ["./app.html", "./src/**/*.{jsx,tsx}", "./src/main.jsx"],
  theme: {
    extend: {
      colors: {
        w1: "#e6e6e6",
        w2: "#c4c4c4",
        g1: "#7a7a7a",
        g2: "#2e2e2e",
        line: "rgba(230, 230, 230, 0.09)",
        signal: "#ff4d00",
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        geist: ['"Geist Variable"', "Geist", "system-ui", "-apple-system", "Helvetica Neue", "Arial", "sans-serif"],
        mono: ['"Geist Mono Variable"', '"Geist Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};
