import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './lib/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#eef7ee',
          100: '#d4ecd5',
          200: '#a8d9ab',
          300: '#72bf77',
          400: '#47a64e',
          500: '#2a8c31',   // Batho Pele primary green
          600: '#1e6e25',
          700: '#18561e',
          800: '#133f17',
          900: '#0c2b10',
        },
        surface: {
          DEFAULT: '#ffffff',
          muted:   '#f8faf8',
          border:  '#e5ede6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 4px 0 rgba(0,0,0,0.06), 0 4px 16px 0 rgba(0,0,0,0.04)',
        'card-hover': '0 4px 12px 0 rgba(0,0,0,0.08), 0 12px 32px 0 rgba(0,0,0,0.06)',
      },
    },
  },
  plugins: [],
}

export default config
