/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          50: '#FDFBF7',
          100: '#FBF8F2',
          200: '#F4EEE2',
          300: '#EADFCB',
        },
        ink: {
          DEFAULT: '#0E2A47',
          light: '#1D4670',
          50: '#F1F5FA',
          100: '#DDE7F2',
          200: '#B9CBE0',
          600: '#1D4670',
          700: '#153456',
          900: '#0A1D31',
        },
        saffron: {
          DEFAULT: '#E98A15',
          light: '#F6B65A',
          50: '#FEF4E6',
          100: '#FCE4BF',
          600: '#D97A08',
        },
        leaf: {
          DEFAULT: '#2E7D5B',
          light: '#4C9E78',
          50: '#EAF4EF',
          100: '#CFE7DA',
          700: '#245F45',
        },
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', '"Segoe UI"', 'Roboto', '"Noto Sans Devanagari"', 'sans-serif'],
        display: ['"Poppins"', '"Inter"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(14, 42, 71, 0.08), 0 8px 30px -12px rgba(14, 42, 71, 0.12)',
        card: '0 1px 2px rgba(14,42,71,0.04), 0 12px 32px -16px rgba(14,42,71,0.18)',
      },
      keyframes: {
        'pulse-ring': {
          '0%': { transform: 'scale(0.9)', opacity: '0.7' },
          '70%': { transform: 'scale(1.6)', opacity: '0' },
          '100%': { transform: 'scale(1.6)', opacity: '0' },
        },
        'sound-wave': {
          '0%, 100%': { transform: 'scaleY(0.4)' },
          '50%': { transform: 'scaleY(1)' },
        },
        'float-up': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(0.24, 0, 0.38, 1) infinite',
        'sound-wave': 'sound-wave 0.9s ease-in-out infinite',
        'float-up': 'float-up 0.4s ease-out both',
      },
    },
  },
  plugins: [],
};
