/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: '#F7F4EC',
          subtle: '#EFEAE0',
        },
        ivory: '#FFFDF8',
        sidebar: {
          DEFAULT: '#24231F',
          hover: '#2F2D28',
          active: '#35332D',
          border: '#38352F',
          text: '#E9E4D8',
          muted: '#A39E93',
        },
        charcoal: {
          DEFAULT: '#25241F',
          deep: '#1C1B17',
        },
        'warm-gray': '#77746B',
        'teal-accent': {
          DEFAULT: '#4F8278',
          hover: '#416D64',
          soft: '#E8F0EE',
        },
        beige: {
          DEFAULT: '#E6E0D4',
          strong: '#D6CEBE',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px rgba(37, 36, 31, 0.04), 0 4px 12px rgba(37, 36, 31, 0.03)',
        topbar: '0 1px 0 rgba(230, 224, 212, 0.9)',
      },
    },
  },
  plugins: [],
};
