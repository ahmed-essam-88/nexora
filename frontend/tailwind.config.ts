import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: { 950: "#05060d", 900: "#0a0c18", 800: "#10132a", 700: "#1a1f3d", 600: "#262c55" }, neon: { DEFAULT: "#7c5cff", soft: "#a592ff", cyan: "#22d3ee", pink: "#f472b6" } },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"], display: ["'Space Grotesk'", "Inter", "sans-serif"] },
      keyframes: { float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-10px)" } }, fadeUp: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "none" } } },
      animation: { float: "float 6s ease-in-out infinite", fadeUp: "fadeUp .5s ease both" },
    },
  },
  plugins: [],
} satisfies Config;
