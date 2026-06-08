/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class", // active le mode sombre basé sur une classe CSS
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        "fs-umi-orange": "rgb(247, 148, 30)",
        "fs-umi-blue": "rgb(20, 119, 171)",
        "fs-umi-dark": "rgb(24, 27, 29)",
      },
    },
  },
  plugins: [],
};