/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        void: "#04090d",
        crt: "#07131a",
        matrix: "#00ff9c",
        cyanHud: "#00e5ff",
        amberHud: "#ffb000",
        alertHud: "#ff3366",
        dimHud: "#6c8f99",
        surface: "rgb(var(--hud-surface) / <alpha-value>)",
        "surface-elevated": "rgb(var(--hud-surface-elevated) / <alpha-value>)",
        "surface-muted": "rgb(var(--hud-surface-muted) / <alpha-value>)",
        border: "rgb(var(--hud-border-rgb) / <alpha-value>)",
        ink: "rgb(var(--hud-ink-rgb) / <alpha-value>)",
        "ink-muted": "rgb(var(--hud-ink-muted-rgb) / <alpha-value>)",
        accent: "rgb(var(--hud-accent-rgb) / <alpha-value>)",
        "accent-fg": "rgb(var(--hud-accent-fg-rgb) / <alpha-value>)",
        success: "rgb(var(--hud-success-rgb) / <alpha-value>)",
        warning: "rgb(var(--hud-warning-rgb) / <alpha-value>)",
        danger: "rgb(var(--hud-danger-rgb) / <alpha-value>)",
      },
      borderRadius: {
        card: "0px",
        control: "0px",
      },
    },
  },
  plugins: [],
};
