import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#FFF5F2',
          100: '#FFE8E1',
          200: '#FFD0C2',
          300: '#FFB09A',
          400: '#FF8566',
          500: '#FF7847',
          600: '#E8431F',
          700: '#C23415',
          800: '#9C2A12',
          900: '#7A2210',
        },
        ink: '#191411',
        safe: '#B9E0FF',
        butter: '#FFE3A3',
        soft: '#5F5751',
        ground: '#F3F2F1',
        tone: '#E6E4E2',
        yes: { DEFAULT: '#12744A', soft: '#DDEFE6' },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

export default config;
