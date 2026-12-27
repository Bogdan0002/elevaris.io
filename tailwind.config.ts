import type { Config } from "tailwindcss"

const config = {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1200px",
      },
    },
    extend: {
      colors: {
        // Plain white and black everywhere, except inside a light website (see templates/specialty/v1/light.css).
        white: "rgb(var(--white-rgb, 255 255 255) / <alpha-value>)",
        black: "rgb(var(--black-rgb, 0 0 0) / <alpha-value>)",
        border: "rgba(255,255,255,0.06)",
        input: "hsl(var(--input))",
        ring: "rgba(255,106,85,0.45)",
        background: "#0B0B0B",
        "background-soft": "#111111",
        foreground: "#FFFFFF",
        "foreground-secondary": "#CFCFCF",
        "foreground-muted": "#9A9A9A",
        primary: {
          DEFAULT: "#FF6A55",
          soft: "#FF836F",
          foreground: "#FFFFFF",
        },
        card: {
          DEFAULT: "#3A1F1A",
          foreground: "#FFFFFF",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "#FF6A55",
          foreground: "#FFFFFF",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        chart: {
          "1": "hsl(var(--chart-1))",
          "2": "hsl(var(--chart-2))",
          "3": "hsl(var(--chart-3))",
          "4": "hsl(var(--chart-4))",
          "5": "hsl(var(--chart-5))",
        },
      },
      borderRadius: {
        lg: "20px",
        md: "12px",
        sm: "8px",
        pill: "999px",
      },
      boxShadow: {
        glow: "0 0 15px rgba(255,106,85,0.2)",
        "glow-strong": "0 0 25px rgba(255,106,85,0.3)",
        card: "0 20px 50px rgba(0,0,0,0.6)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "machine-glow": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.72" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        float: "float 6s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config

export default config

