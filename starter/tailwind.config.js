/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          DEFAULT: "var(--portal-surface)",
          elevated: "var(--portal-surface-elevated)",
          muted: "var(--portal-surface-muted)",
        },
        ink: {
          DEFAULT: "var(--portal-ink)",
          muted: "var(--portal-ink-muted)",
        },
        accent: {
          DEFAULT: "var(--portal-accent)",
          hover: "var(--portal-accent-hover)",
          fg: "var(--portal-accent-fg)",
        },
        border: "var(--portal-border)",
        danger: "var(--portal-danger)",
        success: "var(--portal-success)",
        warning: "var(--portal-warning)",
      },
      borderRadius: {
        card: "var(--portal-radius-card)",
        control: "var(--portal-radius-control)",
      },
    },
  },
  plugins: [],
};
