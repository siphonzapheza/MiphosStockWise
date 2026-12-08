/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f2f6f9',
          100: '#e2ecf3',
          200: '#c2d8e6',
          300: '#96bcd3',
          400: '#6597ba',
          500: '#457b9f',
          600: '#356385',
          700: '#2d506c',
          800: '#29445b',
          900: '#1b2c3d',
          950: '#0f1b27',
        },
        accent: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(15, 27, 39, 0.06), 0 1px 3px rgba(15, 27, 39, 0.08)',
        dropdown: '0 4px 16px rgba(15, 27, 39, 0.14)',
      },
    },
  },
  plugins: [],
}
