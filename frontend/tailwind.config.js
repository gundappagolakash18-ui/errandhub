/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#effaf7',
          100: '#d7f2ea',
          200: '#b0e4d8',
          300: '#7fcdbd',
          400: '#47ad9b',
          500: '#258d7d',
          600: '#147165',
          700: '#125b53',
          800: '#124a45',
          900: '#103d39',
          950: '#0a2927',
        },
        mint: {
          100: '#e4f8ef',
          200: '#c4efdf',
          300: '#91ddc5',
        },
        coral: {
          400: '#f29b7b',
          500: '#e87f5e',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
