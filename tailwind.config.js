/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Digital Karnataka navy (government blue)
        brand: {
          50: '#eef4fb', 100: '#d6e6f7', 200: '#aecbe9', 300: '#79a6d6',
          400: '#3d79bd', 500: '#17519e', 600: '#0b3c7d', 700: '#0a3368',
          800: '#0a2a55', 900: '#071d3d',
        },
        gold: {
          100: '#fff3cf', 300: '#ffd96b', 400: '#f5b800', 500: '#e3a900', 600: '#b98700',
        },
        flag: { red: '#d31919', dark: '#a91f2a' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Noto Sans Kannada', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
