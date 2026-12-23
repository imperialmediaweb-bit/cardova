import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Lobby brass, used by the logged-in app chrome (not by public cards).
        brass: {
          50: '#fbf6ea',
          100: '#f4e9cc',
          200: '#ead49a',
          300: '#e6c67f',
          400: '#d4ae63',
          500: '#b48a3e',
          600: '#9a7432',
          700: '#7a5a26',
          800: '#5c431d',
          900: '#3e2d14',
          950: '#21170a',
        },
        brand: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1',
          600: '#4f46e5',
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        board: ['Board', 'Arial Narrow', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
