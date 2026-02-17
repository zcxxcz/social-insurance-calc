import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        app: {
          bg: "#f3f6f8",
          ink: "#152033",
          slate: "#5f6f85",
          line: "#d7e0ea",
          surface: "#ffffff",
          accent: "#0e7c86",
          accentStrong: "#0a5e65",
          warning: "#b45309",
        },
      },
      boxShadow: {
        panel: "0 20px 55px -34px rgba(15, 32, 60, 0.45)",
      },
      borderRadius: {
        panel: "1.1rem",
      },
      fontFamily: {
        sans: ["var(--font-ibm-plex-sans)", "sans-serif"],
        mono: ["var(--font-ibm-plex-mono)", "monospace"],
      },
      backgroundImage: {
        "mesh-light":
          "radial-gradient(circle at 20% 10%, rgba(14, 124, 134, 0.16), transparent 45%), radial-gradient(circle at 80% 0%, rgba(36, 83, 166, 0.12), transparent 40%), radial-gradient(circle at 50% 100%, rgba(180, 83, 9, 0.08), transparent 34%)",
      },
    },
  },
  plugins: [],
};

export default config;
