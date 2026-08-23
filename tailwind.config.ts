const { fontFamily } = require("tailwindcss/defaultTheme");

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        "bg-base": "#221E19",
        "bg-surface": "#2E2820",
        paper: "#F3EDDD",
        ink: "#EFE6D2",
        "ink-muted": "#A79C87",
        "ink-on-paper": "#2B2620",
        "stamp-red": "#B23A2E",
        "stamp-green": "#4C7A52",
        brass: "#C9A227",
      },
      fontFamily: {
        display: ["var(--font-fraunces)", ...fontFamily.sans],
        body: ["var(--font-ibm-plex-sans)", ...fontFamily.sans],
        data: ["var(--font-ibm-plex-mono)", ...fontFamily.mono],
      },
      keyframes: {
        "stamp-thump": {
          "0%": { transform: "scale(1.15) rotate(0deg)", opacity: 0 },
          "20%": { transform: "scale(1.2) rotate(-5deg)", opacity: 1 },
          "100%": { transform: "scale(1) rotate(-2deg)", opacity: 1 },
        },
      },
      animation: {
        "stamp-thump": "stamp-thump 0.3s ease-out forwards",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};