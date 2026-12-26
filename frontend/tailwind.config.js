/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        blush: "#C86B85",
        lavender: "#F3EFF8",
        navy: "#24344D",
        "pure-white": "#FFFFFF",
        ink: "#2B2D42",
      },
    },
  },
  plugins: [],
};
