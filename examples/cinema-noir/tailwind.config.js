/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#07080c",
        charcoal: "#11131b",
        velvet: "#191c27",
        crimson: "#e50914",
        gold: "#f5c518",
        ivory: "#f5f2eb",
        ash: "#9c9890",
        surface: "rgb(var(--cn-surface) / <alpha-value>)",
        "surface-elevated": "rgb(var(--cn-surface-elevated) / <alpha-value>)",
        "surface-muted": "rgb(var(--cn-surface-muted) / <alpha-value>)",
        border: "rgb(var(--cn-border-rgb) / <alpha-value>)",
        ink: "rgb(var(--cn-ink-rgb) / <alpha-value>)",
        "ink-muted": "rgb(var(--cn-ink-muted-rgb) / <alpha-value>)",
        accent: "rgb(var(--cn-accent-rgb) / <alpha-value>)",
        "accent-fg": "rgb(var(--cn-accent-fg-rgb) / <alpha-value>)",
        success: "rgb(var(--cn-success-rgb) / <alpha-value>)",
        warning: "rgb(var(--cn-warning-rgb) / <alpha-value>)",
        danger: "rgb(var(--cn-danger-rgb) / <alpha-value>)",
      },
      borderRadius: {
        card: "16px",
        control: "10px",
      },
    },
  },
  plugins: [],
};
