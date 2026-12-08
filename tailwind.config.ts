import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#080B16",
          secondary: "#11182A",
          tertiary: "#161F36",
        },
        accent: {
          primary: "#8B5CF6",
          secondary: "#06B6D4",
          success: "#22C55E",
          warning: "#F59E0B",
          danger: "#EF4444",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Consolas", "monospace"],
      },
      backgroundImage: {
        "glass-gradient":
          "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.02) 100%)",
        "radial-glow":
          "radial-gradient(ellipse at top right, rgba(139,92,246,0.16), transparent 55%), radial-gradient(ellipse at bottom left, rgba(6,182,212,0.12), transparent 55%)",
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08)",
        glow: "0 0 24px rgba(139, 92, 246, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
