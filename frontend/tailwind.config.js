/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./frontend/views/**/*.ejs",
    "./frontend/public/js/**/*.js",
  ],
  theme: {
    extend: {
      colors: {
        // BACKEND/CLIENT NOTE: change these to the client's brand colors
        brand: {
          DEFAULT: "#0f766e",
          dark: "#115e59",
        },
        ink: "#111827",
        muted: "#6b7280",
      },
      fontFamily: {
        // Keep to two fonts total (heading + body)
        sans: ["Inter", "system-ui", "sans-serif"],
        display: ["Playfair Display", "serif"],
      },
    },
  },
  plugins: [],
};
