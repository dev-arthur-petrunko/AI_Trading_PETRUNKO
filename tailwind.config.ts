import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#070C13",
        panel: "rgba(16,23,34,0.75)",
        stroke: "#273C53",
        bull: "#45B584",
        bear: "#D05D6C",
        cyan: "#58ACCA",
        amber: "#DCA347",
        ink: "#C8D5E4",
        dim: "#6E88A6",
      },
      fontFamily: {
        mono: ["JetBrains Mono", "IBM Plex Mono", "ui-monospace", "monospace"],
        head: ["Orbitron", "Rajdhani", "system-ui", "sans-serif"],
        ui: ["Rajdhani", "Orbitron", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
