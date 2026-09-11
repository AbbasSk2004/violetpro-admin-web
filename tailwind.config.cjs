/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        violetpro: {
          // Deep Brand Navy/Violet (sidebars, dark topbar, heavy headers)
          navy: '#1B1E3B',
          deep: '#22285C',

          // Vibrant Brand Yellow/Gold (utility bar, primary highlights, badges)
          yellow: '#FFDF00',
          gold: '#F5C832',

          // Secondary Brand Blue ("Pro" in logo, primary action states)
          blue: '#2B429A',
          accent: '#3B52A4',

          // Neutral Surfaces & Card Backdrops
          lightBg: '#F8FAFC',
          cardBg: '#FFFFFF',
          darkBg: '#0D0F1D',
          border: '#E2E8F0',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Poppins', 'Montserrat', 'sans-serif'],
      },
      boxShadow: {
        'violet-sm': '0 2px 8px rgba(34, 40, 92, 0.08)',
        'violet-md': '0 4px 16px rgba(34, 40, 92, 0.12)',
      },
    },
  },
  plugins: [],
};
