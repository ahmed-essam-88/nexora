import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: { 950: "#0b0a08", 900: "#12110d", 800: "#1b1915", 700: "#292620", 600: "#3a352c" }, neon: { DEFAULT: "#d9a648", soft: "#eccb8a", cyan: "#8fb3a1", pink: "#c4795a" } },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"], display: ["'Space Grotesk'", "Inter", "sans-serif"] },
      keyframes: { float: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-10px)" } }, fadeUp: { from: { opacity: "0", transform: "translateY(12px)" }, to: { opacity: "1", transform: "none" } } },
      animation: { float: "float 6s ease-in-out infinite", fadeUp: "fadeUp .5s ease both" },
    },
  },
  plugins: [],
} satisfies Config;
