import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./apps/web/src/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-jakarta)", "Plus Jakarta Sans", "system-ui", "sans-serif"],
      },
      colors: {
        brand: {
          DEFAULT: "#E23744",
          dark: "#C2212D",
          light: "#FFF0F0",
          soft: "#FFE4E6",
        },
        ink: "#1C1C1C",
        cream: {
          50: "#FDFBF7",
          100: "#F8F4EB",
          200: "#EDE4D1",
        },
        navy: {
          800: "#1E293B",
          900: "#0F172A",
          950: "#020617",
        },
        saffron: {
          500: "#E23744",
          600: "#C2212D",
          700: "#9F1239",
        },
        tiffin: {
          green: "#16A34A",
          greenLight: "#DCFCE7",
          greenDark: "#15803D",
        },
      },
    },
  },
  plugins: [],
};

export default config;
