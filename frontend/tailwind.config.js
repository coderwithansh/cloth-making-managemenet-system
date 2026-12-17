/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        boutique: {
          gold: '#D4AF37',
          'gold-light': '#F3E5AB',
          'gold-dark': '#996515',
          emerald: '#0F52BA', // Luxury deep hue
          wine: '#722F37',
          slate: '#1E293B',
          cream: '#FFFDD0',
        },
      },
    },
  },
  plugins: [],
};
