/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bento-canvas)",
        panel: "var(--bento-panel)",
        subtle: "var(--bento-subtle)",
        surface: "rgb(var(--bento-surface-rgb) / <alpha-value>)",
        "surface-elevated": "rgb(var(--bento-panel-rgb) / <alpha-value>)",
        "surface-muted": "rgb(var(--bento-subtle-rgb) / <alpha-value>)",
        border: "rgb(var(--bento-border-rgb) / <alpha-value>)",
        ink: {
          DEFAULT: "rgb(var(--bento-ink-rgb) / <alpha-value>)",
          muted: "rgb(var(--bento-ink-muted-rgb) / <alpha-value>)",
          faint: "var(--bento-ink-faint)",
        },
        accent: {
          DEFAULT: "rgb(var(--bento-accent-rgb) / <alpha-value>)",
          hover: "var(--bento-accent-hover)",
          soft: "var(--bento-accent-soft)",
          fg: "rgb(var(--bento-accent-fg-rgb) / <alpha-value>)",
        },
        "accent-fg": "rgb(var(--bento-accent-fg-rgb) / <alpha-value>)",
        hairline: "var(--bento-hairline)",
        ok: "var(--bento-ok)",
        warn: "var(--bento-warn)",
        err: "var(--bento-err)",
        success: "rgb(var(--bento-ok-rgb) / <alpha-value>)",
        warning: "rgb(var(--bento-warn-rgb) / <alpha-value>)",
        danger: "rgb(var(--bento-err-rgb) / <alpha-value>)",
      },
      borderRadius: {
        card: "20px",
        control: "12px",
      },
    },
  },
  plugins: [],
};
