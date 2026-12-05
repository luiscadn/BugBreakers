/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        marca: { 50: '#eff8ff', 100: '#d9eeff', 600: '#0b63b6', 700: '#084f93', 800: '#073f75' },
      },
      minHeight: { tactil: '44px' },
      minWidth: { tactil: '44px' },
    },
  },
  plugins: [],
}
