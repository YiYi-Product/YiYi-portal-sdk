/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sakura: {
          50: "#fff5f9",
          100: "#fce7f3",
          200: "#fbcfe8",
          400: "#f472b6",
          500: "#ec4899",
          600: "#db2777",
        },
        wisteria: {
          50: "#f5f3ff",
          100: "#ede9fe",
          400: "#a78bfa",
          500: "#8b5cf6",
          600: "#7c3aed",
        },
        ink: {
          DEFAULT: "#3b2337",
          muted: "#7c5a74",
          soft: "#a78aa1",
        },
        surface: "rgb(var(--sk-surface) / <alpha-value>)",
        "surface-elevated": "rgb(var(--sk-surface-elevated) / <alpha-value>)",
        "surface-muted": "rgb(var(--sk-surface-muted) / <alpha-value>)",
        border: "rgb(var(--sk-border) / <alpha-value>)",
        accent: "rgb(var(--sk-accent) / <alpha-value>)",
        "accent-fg": "rgb(var(--sk-accent-fg) / <alpha-value>)",
        success: "rgb(var(--sk-success) / <alpha-value>)",
        warning: "rgb(var(--sk-warning) / <alpha-value>)",
        danger: "rgb(var(--sk-danger) / <alpha-value>)",
      },
      borderRadius: {
        card: "24px",
        control: "16px",
      },
    },
  },
  plugins: [],
};
